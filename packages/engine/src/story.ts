import type { Stream } from "./random.ts"
import { type GameEvent, type GameResult, ROLES, type Role } from "./types.ts"

type Side = 0 | 1
type Tone = GameResult["tone"]
type Range = readonly [min: number, max: number]
type LineupRatings = Readonly<Record<Role, number>>
type Kill = Pick<Extract<GameEvent, { k: "kill" }>, "side" | "killer" | "victim" | "assists">

interface Choice<T> {
  readonly value: T
  readonly weight: number
}

interface ToneRules {
  readonly seconds: Range
  readonly fights: Range
  readonly winPercent: (fight: number, fights: number) => number
}

interface FightPlan {
  readonly winner: Side
  readonly kills: readonly Kill[]
}

interface Fight {
  readonly winner: Side
  readonly end: number
  readonly events: readonly GameEvent[]
}

interface Objective {
  readonly k: "turtle" | "lord"
  readonly first: Range
  readonly gap: Range
}

export interface StoryInput {
  readonly no: number
  readonly winner: 0 | 1
  readonly winPpm: number
  readonly ratings: readonly [LineupRatings, LineupRatings]
}

export interface RoleStats {
  readonly kills: number
  readonly deaths: number
  readonly assists: number
}

export interface Highlight {
  readonly side: 0 | 1
  readonly role: Role
  readonly count: 3 | 4 | 5
  readonly at: number
}

const TONES: Readonly<Record<Tone, ToneRules>> = {
  stomp: { seconds: [600, 780], fights: [6, 8], winPercent: () => 85 },
  normal: { seconds: [780, 1080], fights: [7, 9], winPercent: () => 68 },
  close: { seconds: [1020, 1380], fights: [9, 12], winPercent: () => 55 },
  comeback: {
    seconds: [1080, 1500],
    fights: [9, 12],
    winPercent: (fight, fights) => (fight < Math.floor((fights * 6) / 10) ? 30 : 85),
  },
}
const KILL_WEIGHT: LineupRatings = { EXP: 13, JGL: 28, MID: 22, GOLD: 30, ROAM: 7 }
const ASSIST_PERCENT: LineupRatings = { EXP: 45, JGL: 50, MID: 60, GOLD: 40, ROAM: 75 }
const FIGHT_SIZES: readonly Choice<number>[] = [
  { value: 1, weight: 34 },
  { value: 2, weight: 38 },
  { value: 3, weight: 20 },
  { value: 4, weight: 7 },
  { value: 5, weight: 1 },
]
const CARRY_PERCENT = 10
const KILL_GAP: Range = [2, 6]
const FIRST_FIGHT: Range = [50, 80]
const LAST_FIGHT_BEFORE_END = 70
const TURTLE: Objective = { k: "turtle", first: [130, 150], gap: [150, 170] }
const LAST_TURTLE = 480
const LORD: Objective = { k: "lord", first: [490, 520], gap: [170, 200] }
const LAST_LORD_BEFORE_END = 30
const OBJECTIVE_PERCENT = 75
const TOWERS: Range = [2, 4]
const EVENT_ORDER: Readonly<Record<GameEvent["k"], number>> = { kill: 0, turtle: 1, lord: 2, tower: 3, base: 4 }
const MVP_ORDER: readonly Role[] = ["GOLD", "JGL", "MID", "EXP", "ROAM"]

function other(side: Side): Side {
  return side === 0 ? 1 : 0
}

function between(rng: Stream, [min, max]: Range): number {
  return min + rng.int(max - min + 1)
}

function weighted<T>(rng: Stream, choices: readonly Choice<T>[]): Choice<T> {
  let total = 0
  for (const choice of choices) total += choice.weight
  let left = rng.int(total)
  for (const choice of choices) {
    left -= choice.weight
    if (left < 0) return choice
  }
  throw new RangeError("weighted draw outside the total weight")
}
function drawTone(rng: Stream, winPpm: number): Tone {
  const winPercent = Math.floor(winPpm / 10000)
  const upset = winPercent < 50
  const stomp = upset ? 10 : 15 + Math.floor((winPercent - 50) / 2)
  const comeback = upset ? 15 : 10
  const close = upset ? 30 : 25
  const draw = rng.int(100)
  if (draw < stomp) return "stomp"
  if (draw < stomp + comeback) return "comeback"
  return draw < stomp + comeback + close ? "close" : "normal"
}

function killerChoices(ratings: LineupRatings): Choice<Role>[] {
  return ROLES.map((role) => ({ value: role, weight: KILL_WEIGHT[role] * Math.max(1, ratings[role] - 50) }))
}

function drawKills(
  rng: Stream,
  winner: Side,
  counts: Readonly<Record<"strong" | "weak", number>>,
  killers: readonly [readonly Choice<Role>[], readonly Choice<Role>[]],
): Kill[] {
  const drawCarry = (side: Side): Role | null => {
    const count = side === winner ? counts.strong : counts.weak
    return count >= 3 && rng.int(100) < CARRY_PERCENT ? weighted(rng, killers[side]).value : null
  }
  const carries = [drawCarry(0), drawCarry(1)] as const
  const alive: [readonly Role[], readonly Role[]] = [ROLES, ROLES]
  const drawKill = (side: Side): Kill => {
    const foe = other(side)
    const living = killers[side].filter((choice) => alive[side].includes(choice.value))
    const killer = carries[side] ?? weighted(rng, living).value
    const spared = alive[foe].filter((role) => role !== carries[foe])
    const targets = spared.length > 0 ? spared : alive[foe]
    const victim = targets[rng.int(targets.length)]
    if (victim === undefined) throw new RangeError("victim draw outside the living players")
    alive[foe] = alive[foe].filter((role) => role !== victim)
    const assists = ROLES.filter((mate) => mate !== killer && rng.int(100) < ASSIST_PERCENT[mate])
    return { side, killer, victim, assists }
  }
  const kills: Kill[] = []
  for (let i = 0; i < counts.strong; i++) {
    if (i < counts.weak) kills.push(drawKill(other(winner)))
    kills.push(drawKill(winner))
  }
  return kills
}

function planFights(rng: Stream, input: StoryInput, tone: ToneRules): FightPlan[] {
  const killers = [killerChoices(input.ratings[0]), killerChoices(input.ratings[1])] as const
  const count = between(rng, tone.fights)
  const plans: FightPlan[] = []
  for (let i = 0; i < count; i++) {
    const won = i === count - 1 || rng.int(100) < tone.winPercent(i, count)
    const winner = won ? input.winner : other(input.winner)
    const strong = i === 0 ? 1 : weighted(rng, FIGHT_SIZES).value
    const weak = i === 0 ? 0 : rng.int(strong)
    plans.push({ winner, kills: drawKills(rng, winner, { strong, weak }, killers) })
  }
  return plans
}

function scheduleFights(rng: Stream, plans: readonly FightPlan[], seconds: number): Fight[] {
  const first = between(rng, FIRST_FIGHT)
  const span = seconds - LAST_FIGHT_BEFORE_END - first
  return plans.map(({ winner, kills }, fight) => {
    let end = first + Math.floor((span * fight) / (plans.length - 1))
    const events = kills.map((kill, i): GameEvent => {
      if (i > 0) end += between(rng, KILL_GAP)
      return { k: "kill", at: end, fight, ...kill }
    })
    return { winner, end, events }
  })
}

function objectiveTimes(rng: Stream, { first, gap }: Objective, until: number): number[] {
  const times: number[] = []
  for (let at = between(rng, first); at <= until; at += between(rng, gap)) times.push(at)
  return times
}

function drawTowers(rng: Stream, winner: Side, seconds: number): GameEvent[] {
  const quarter = Math.floor(seconds / 4)
  const count = between(rng, TOWERS)
  const step = Math.floor(quarter / count)
  return Array.from({ length: count }, (_, i) => ({
    k: "tower",
    at: seconds - quarter + i * step + rng.int(step),
    side: winner,
  }))
}

export function tellGame(input: StoryInput, rng: Stream): GameResult {
  const { no, winner } = input
  const tone = drawTone(rng, input.winPpm)
  const seconds = between(rng, TONES[tone].seconds)
  const plans = planFights(rng, input, TONES[tone])
  const fights = scheduleFights(rng, plans, seconds)

  const drawObjectives = (objective: Objective, until: number): GameEvent[] =>
    objectiveTimes(rng, objective, until).map((at) => {
      const ahead = fights.reduce((side, fight) => (fight.end <= at ? fight.winner : side), winner)
      return { k: objective.k, at, side: rng.int(100) < OBJECTIVE_PERCENT ? ahead : other(ahead) }
    })
  const events: GameEvent[] = [
    ...fights.flatMap((fight) => fight.events),
    ...drawObjectives(TURTLE, LAST_TURTLE),
    ...drawObjectives(LORD, seconds - LAST_LORD_BEFORE_END),
    ...drawTowers(rng, winner, seconds),
    { k: "base", at: seconds, side: winner },
  ]
  events.sort((a, b) => a.at - b.at || EVENT_ORDER[a.k] - EVENT_ORDER[b.k])
  return { no, winner, tone, seconds, events, mvp: mvpOf(events, winner) }
}

export function foldStats(
  events: readonly GameEvent[],
): readonly [Readonly<Record<Role, RoleStats>>, Readonly<Record<Role, RoleStats>>] {
  const zero = () => ({ kills: 0, deaths: 0, assists: 0 })
  const lineup = () => ({ EXP: zero(), JGL: zero(), MID: zero(), GOLD: zero(), ROAM: zero() })
  const stats = [lineup(), lineup()] as const
  for (const event of events) {
    if (event.k !== "kill") continue
    stats[event.side][event.killer].kills++
    stats[other(event.side)][event.victim].deaths++
    for (const mate of event.assists) stats[event.side][mate].assists++
  }
  return stats
}

export function highlights(events: readonly GameEvent[]): readonly Highlight[] {
  const streaks = new Map<string, { side: Side; role: Role; count: number; at: number }>()
  for (const event of events) {
    if (event.k !== "kill") continue
    const { side, killer: role, at } = event
    const key = `${event.fight}/${side}/${role}`
    streaks.set(key, { side, role, count: (streaks.get(key)?.count ?? 0) + 1, at })
  }
  return [...streaks.values()]
    .flatMap(({ count, ...moment }): Highlight[] =>
      count === 3 || count === 4 || count === 5 ? [{ ...moment, count }] : [],
    )
    .sort((a, b) => a.at - b.at)
}

export function mvpScore({ kills, deaths, assists }: RoleStats): number {
  return 6 * kills + 3 * assists - 4 * deaths
}

export function mvpOf(events: readonly GameEvent[], winner: 0 | 1): Role {
  const stats = foldStats(events)[winner]
  return MVP_ORDER.reduce((best, role) => (mvpScore(stats[role]) > mvpScore(stats[best]) ? role : best))
}
