import {
  type GameEvent,
  type GameResult,
  type Highlight,
  highlights,
  ROLES,
  type Role,
  type SeriesResult,
  stream,
} from "@moonrise/engine"

type Side = 0 | 1

export interface Point {
  readonly x: number
  readonly y: number
}

export interface Marker extends Point {
  readonly side: Side
  readonly role: Role
  readonly faded: boolean
}

interface Beat {
  readonly score: readonly [number, number]
  readonly clock: string
  readonly event: GameEvent | null
  readonly banner: Highlight | null
  readonly slowMotion: boolean
}

export interface Frame extends Beat {
  readonly second: number
  readonly markers: readonly Marker[]
}

/** Prepared once per game. Read it with `frameAt` and `advance` only. */
export interface Timeline {
  readonly seconds: number
  /** One entry per whole second. */
  readonly beats: readonly Beat[]
  /** x and y of every player, `STEPS` times per second. */
  readonly track: Float32Array
  /** One flag per whole second and player. */
  readonly faded: Uint8Array
}

export interface SeedParts {
  readonly seed: string
  readonly seriesId: string
}

export interface Playback {
  readonly from: number
  readonly elapsedMs: number
  readonly speed: 1 | 2 | 4
}

interface Player {
  readonly side: Side
  readonly role: Role
  readonly anchor: Point
  readonly base: Point
}

interface Walker {
  x: number
  y: number
  fixed: boolean
  goal: Point
  due: number
}

interface Meeting {
  readonly start: number
  readonly end: number
  readonly center: Point
  readonly side: Side | null
}

interface Fight {
  readonly start: number
  end: number
  readonly kills: [number, number]
}

/** Landmarks on the 100x100 map, for drawing it. `bases` is indexed by side. */
export const MAP: {
  readonly bases: readonly [Point, Point]
  readonly turtle: Point
  readonly lord: Point
} = { bases: [at(8, 92), at(92, 8)], turtle: at(32, 32), lord: at(68, 68) }

const ANCHORS: Readonly<Record<Role, Point>> = {
  EXP: at(12, 34),
  JGL: at(34, 62),
  MID: at(44, 56),
  GOLD: at(62, 90),
  ROAM: at(54, 84),
}
const ROADS: readonly (readonly [Point, Point])[] = [
  [at(26, 26), at(74, 74)],
  [at(34, 66), at(66, 34)],
  [at(18, 46), at(20, 20)],
  [at(46, 18), at(20, 20)],
  [at(54, 82), at(80, 80)],
  [at(82, 54), at(80, 80)],
]
const GAME_SECONDS_PER_SECOND = 60
const SLOW_RATE = 0.4
const FADE = 12
const WALK_LEAD = 3
const ARRIVE_EARLY = 0.5
const MEETING_TAIL = 3
const BANNER = 40
const STEPS = 8
// Markers 7.2 apart that move at most 3.9 per step stay sqrt(7.2 * 7.2 - 3.9 * 3.9) = 6.05 apart between steps.
const SPACING = 7.2
const LONGEST_STEP = 3.9
const MEETING_RADIUS = 12.5
const BASE_RADIUS = 6.2
const WALK_SPEED = 12
const RUN_SPEED = 30
const MARGIN = 1
const PUSH_ROUNDS = 12
// Turning every push the same way lets two markers walk around each other instead of blocking.
const PUSH_TURN = 0.6

const PLAYERS: readonly Player[] = ([0, 1] as const).flatMap((side) =>
  ROLES.map((role, i) => ({
    side,
    role,
    anchor: forSide(side, ANCHORS[role]),
    base: onRing(MAP.bases[side], side, { radius: BASE_RADIUS, turns: i / ROLES.length }),
  })),
)

const WIDTH = 2 * PLAYERS.length

function at(x: number, y: number): Point {
  return { x, y }
}

function forSide(side: Side, { x, y }: Point): Point {
  return side === 0 ? { x, y } : { x: y, y: x }
}

function onRing(center: Point, side: Side, { radius, turns }: { radius: number; turns: number }): Point {
  const angle = turns * 2 * Math.PI
  const offset = forSide(side, at(radius * Math.cos(angle), radius * Math.sin(angle)))
  return at(center.x + offset.x, center.y + offset.y)
}

// Each side fills the half of the ring that faces its own base, in canonical role order.
function meetingPlace(center: Point, { side, role }: Player): Point {
  return onRing(center, side, { radius: MEETING_RADIUS, turns: 3 / 8 + (2 - ROLES.indexOf(role)) / 10 })
}

function read(values: ArrayLike<number>, index: number): number {
  const value = values[index]
  if (value === undefined) throw new RangeError(`no value at ${index}`)
  return value
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function fightsOf(game: GameResult): Fight[] {
  const fights = new Map<number, Fight>()
  for (const event of game.events) {
    if (event.k !== "kill") continue
    const fight = fights.get(event.fight) ?? { start: event.at, end: event.at, kills: [0, 0] }
    fight.end = event.at
    fight.kills[event.side]++
    fights.set(event.fight, fight)
  }
  return [...fights.values()]
}

function buildBeats(game: GameResult, fights: readonly Fight[]): Beat[] {
  const slow = [
    ...fights
      .filter(({ kills }, i) => Math.max(...kills) >= 3 || i === fights.length - 1)
      .map(({ start, end }) => ({ from: start - WALK_LEAD, to: end + FADE })),
    ...game.events
      .filter((event) => event.k === "lord")
      .map((event) => ({ from: event.at - WALK_LEAD, to: event.at + MEETING_TAIL })),
  ]
  const banners = highlights(game.events)
  const score: [number, number] = [0, 0]
  let seen = 0
  return Array.from({ length: game.seconds + 1 }, (_, second) => {
    for (let next = game.events[seen]; next && next.at <= second; next = game.events[++seen]) {
      if (next.k === "kill") score[next.side]++
    }
    const minutes = Math.floor(second / 60)
    return {
      score: [score[0], score[1]],
      clock: `${String(minutes).padStart(2, "0")}:${String(second % 60).padStart(2, "0")}`,
      event: game.events[seen - 1] ?? null,
      banner: banners.findLast((banner) => banner.at <= second && second < banner.at + BANNER) ?? null,
      slowMotion: slow.some(({ from, to }) => from <= second && second < to),
    }
  })
}

function buildFaded(game: GameResult): Uint8Array {
  const faded = new Uint8Array((game.seconds + 1) * PLAYERS.length)
  for (const event of game.events) {
    if (event.k !== "kill") continue
    const victim = PLAYERS.findIndex(({ side, role }) => side !== event.side && role === event.victim)
    for (let second = event.at; second < event.at + FADE && second <= game.seconds; second++) {
      faded[second * PLAYERS.length + victim] = 1
    }
  }
  return faded
}

function planMeetings(game: GameResult, fights: readonly Fight[], seed: SeedParts): Meeting[] {
  const rng = stream(seed.seed, "map", seed.seriesId, game.no)
  const battles = fights.map(({ start, end }) => {
    const [from, to] = ROADS[rng.int(ROADS.length)] ?? [MAP.turtle, MAP.lord]
    const part = rng.int(101) / 100
    const center = at(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part)
    return { start, end: end + MEETING_TAIL, center, side: null }
  })
  const objectives = game.events.flatMap((event) =>
    event.k === "turtle" || event.k === "lord"
      ? [{ start: event.at, end: event.at + MEETING_TAIL, center: MAP[event.k], side: event.side }]
      : [],
  )
  return [...battles, ...objectives]
}

function walk(walker: Walker, second: number): void {
  const dx = walker.goal.x - walker.x
  const dy = walker.goal.y - walker.y
  const left = Math.hypot(dx, dy)
  const due = walker.due - ARRIVE_EARLY - second
  const speed = due > 0 ? clamp(left / due, WALK_SPEED, RUN_SPEED) : WALK_SPEED
  const reach = speed / STEPS
  if (left <= reach) {
    Object.assign(walker, walker.goal)
    return
  }
  walker.x += (dx * reach) / left
  walker.y += (dy * reach) / left
}

function pushApart(a: Walker, b: Walker): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const gap = Math.sqrt(dx * dx + dy * dy)
  if (gap >= SPACING || (a.fixed && b.fixed)) return false
  const push = (SPACING - gap + 0.01) / gap
  const px = push * (dx - PUSH_TURN * dy)
  const py = push * (dy + PUSH_TURN * dx)
  const shareA = a.fixed ? 0 : b.fixed ? 1 : 0.5
  a.x = clamp(a.x - px * shareA, MARGIN, 100 - MARGIN)
  a.y = clamp(a.y - py * shareA, MARGIN, 100 - MARGIN)
  b.x = clamp(b.x + px * (1 - shareA), MARGIN, 100 - MARGIN)
  b.y = clamp(b.y + py * (1 - shareA), MARGIN, 100 - MARGIN)
  return true
}

function separate(walkers: readonly Walker[]): boolean {
  for (let round = 0; round < PUSH_ROUNDS; round++) {
    let pushed = false
    walkers.forEach((a, i) => {
      for (let j = i + 1; j < walkers.length; j++) {
        const b = walkers[j]
        if (b && pushApart(a, b)) pushed = true
      }
    })
    if (!pushed) return true
  }
  return false
}

// Markers move one after another. One that cannot keep the distance or the speed limit waits for this step.
function takeStep(walkers: readonly Walker[], second: number): boolean {
  const before = walkers.map(({ x, y }) => at(x, y))
  const isShort = ({ x, y }: Walker, i: number) => {
    const old = before[i]
    return old !== undefined && Math.hypot(x - old.x, y - old.y) <= LONGEST_STEP
  }
  let moved = false
  for (const walker of walkers) {
    if (walker.fixed || (walker.x === walker.goal.x && walker.y === walker.goal.y)) continue
    moved = true
    const last = walkers.map(({ x, y }) => at(x, y))
    walk(walker, second)
    if (separate(walkers) && walkers.every(isShort)) continue
    walkers.forEach((other, i) => {
      Object.assign(other, last[i])
    })
  }
  return moved
}

function buildTrack(seconds: number, meetings: readonly Meeting[], faded: Uint8Array): Float32Array {
  const track = new Float32Array((seconds * STEPS + 1) * WIDTH)
  const walkers = PLAYERS.map(({ anchor }): Walker => ({ ...anchor, fixed: false, goal: anchor, due: 0 }))
  const save = (step: number) => {
    walkers.forEach(({ x, y }, i) => {
      track[step * WIDTH + 2 * i] = x
      track[step * WIDTH + 2 * i + 1] = y
    })
  }
  for (let second = 0; second <= seconds; second++) {
    const near = meetings.filter(({ start, end }) => start - WALK_LEAD <= second && second < end)
    walkers.forEach((walker, i) => {
      const player = PLAYERS[i]
      if (!player) return
      const fixed = faded[second * PLAYERS.length + i] === 1
      if (walker.fixed && !fixed) Object.assign(walker, player.base)
      const meeting = near.find(({ side }) => side === null || side === player.side)
      walker.fixed = fixed
      walker.goal = meeting ? meetingPlace(meeting.center, player) : player.anchor
      walker.due = meeting ? meeting.start : 0
    })
    save(second * STEPS)
    if (second === seconds) break
    let moving = true
    for (let step = 1; step <= STEPS; step++) {
      if (moving) moving = takeStep(walkers, second + (step - 1) / STEPS)
      save(second * STEPS + step)
    }
  }
  return track
}

export function buildTimeline(game: GameResult, seed: SeedParts): Timeline {
  const fights = fightsOf(game)
  const faded = buildFaded(game)
  return {
    seconds: game.seconds,
    beats: buildBeats(game, fights),
    track: buildTrack(game.seconds, planMeetings(game, fights, seed), faded),
    faded,
  }
}

function beatAt({ beats }: Timeline, second: number): Beat {
  const beat = beats[Math.floor(second)]
  if (!beat) throw new RangeError(`no beat at ${second}`)
  return beat
}

export function frameAt(timeline: Timeline, gameSecond: number): Frame {
  const { seconds, track, faded } = timeline
  const second = clamp(gameSecond, 0, seconds)
  const step = Math.floor(second * STEPS)
  const here = step * WIDTH
  const next = Math.min(step + 1, seconds * STEPS) * WIDTH
  const markers = PLAYERS.map(({ side, role }, i) => {
    const isFaded = read(faded, Math.floor(second) * PLAYERS.length + i) === 1
    // A faded marker stays put, so its last step never glides towards the base.
    const part = isFaded ? 0 : second * STEPS - step
    const x = read(track, here + 2 * i)
    const y = read(track, here + 2 * i + 1)
    return {
      side,
      role,
      faded: isFaded,
      x: x + (read(track, next + 2 * i) - x) * part,
      y: y + (read(track, next + 2 * i + 1) - y) * part,
    }
  })
  const { score, clock, event, banner, slowMotion } = beatAt(timeline, second)
  return { second, score, clock, event, banner, slowMotion, markers }
}

export function advance(timeline: Timeline, { from, elapsedMs, speed }: Playback): number {
  let second = clamp(from, 0, timeline.seconds)
  let left = (Math.max(0, elapsedMs) / 1000) * GAME_SECONDS_PER_SECOND * speed
  while (second < timeline.seconds) {
    const rate = beatAt(timeline, second).slowMotion ? SLOW_RATE : 1
    const edge = Math.floor(second) + 1
    const cost = (edge - second) / rate
    if (left < cost) return Math.min(edge, second + left * rate)
    left -= cost
    second = edge
  }
  return timeline.seconds
}

export function needsBroadcast({ bestOf, games, ovr10, stageId, teamIds, winner }: SeriesResult): boolean {
  const lead = winner === 0 ? ovr10[1] - ovr10[0] : ovr10[0] - ovr10[1]
  const isKnockout = stageId.startsWith("p") || stageId.startsWith("e")
  return games.length === bestOf || lead >= 30 || (isKnockout && teamIds.includes("me"))
}
