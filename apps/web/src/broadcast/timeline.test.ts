import { foldStats, type GameResult, highlights, ROLES, type SeriesResult, stream, tellGame } from "@moonrise/engine"
import * as fc from "fast-check"
import { describe, expect, test } from "vitest"
import {
  advance,
  buildTimeline,
  type Frame,
  frameAt,
  MAP,
  type Marker,
  needsBroadcast,
  type Timeline,
} from "./timeline.ts"

const GAMES = 500
const SPACING = 6
const FADE = 12
const WALK_LEAD = 3
const LARGEST_MOVE_PER_SECOND = 32
const FRAMES_PER_SECOND = 60

function tell(i: number): GameResult {
  const rng = stream("timeline-input", i)
  const lineup = () => ({
    EXP: 76 + rng.int(17),
    JGL: 76 + rng.int(17),
    MID: 76 + rng.int(17),
    GOLD: 76 + rng.int(17),
    ROAM: 76 + rng.int(17),
  })
  return tellGame(
    {
      no: 1 + rng.int(7),
      winner: rng.int(2) === 0 ? 0 : 1,
      winPpm: 400000 + rng.int(350000),
      ratings: [lineup(), lineup()],
    },
    stream("timeline-story", i),
  )
}

const stories = Array.from({ length: GAMES }, (_, i) => {
  const game = tell(i)
  return { game, timeline: buildTimeline(game, { seed: "season", seriesId: `w1-${i}` }) }
})

function story(i: number): { game: GameResult; timeline: Timeline } {
  const found = stories[i]
  if (!found) throw new RangeError(`no story ${i}`)
  return found
}

function distance(a: Marker, b: Marker): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

function closest(markers: readonly Marker[]): number {
  let least = Number.POSITIVE_INFINITY
  markers.forEach((a, i) => {
    for (let j = i + 1; j < markers.length; j++) {
      const b = markers[j]
      if (b) least = Math.min(least, distance(a, b))
    }
  })
  return least
}

function killsOf(game: GameResult) {
  return game.events.filter((event) => event.k === "kill")
}

function fightsOf(game: GameResult) {
  const all = killsOf(game)
  return [...new Set(all.map((kill) => kill.fight))].map((fight) => {
    const kills = all.filter((kill) => kill.fight === fight)
    const start = Math.min(...kills.map((kill) => kill.at))
    const bySide = [0, 1].map((side) => kills.filter((kill) => kill.side === side).length)
    return { start, end: Math.max(...kills.map((kill) => kill.at)), most: Math.max(...bySide) }
  })
}

function markerOf(frame: Frame, side: 0 | 1, role: string): Marker {
  const found = frame.markers.find((marker) => marker.side === side && marker.role === role)
  if (!found) throw new RangeError(`no marker ${side} ${role}`)
  return found
}

describe("frames", () => {
  test("the last frame equals the folded statistics of the game", () => {
    for (const { game, timeline } of stories) {
      const [left, right] = foldStats(game.events)
      const sum = (stats: typeof left, key: "kills" | "deaths") => ROLES.reduce((n, role) => n + stats[role][key], 0)
      const last = frameAt(timeline, game.seconds)
      expect(last.score).toEqual([sum(left, "kills"), sum(right, "kills")])
      expect(last.score).toEqual([sum(right, "deaths"), sum(left, "deaths")])
      expect(last.event).toEqual({ k: "base", at: game.seconds, side: game.winner })
    }
  })

  test("score, ticker and banner follow the events up to the second", async () => {
    await fc.assert(
      fc.property(fc.nat(GAMES - 1), fc.double({ min: 0, max: 1, noNaN: true }), (i, part) => {
        const { game, timeline } = story(i)
        const second = part * game.seconds
        const frame = frameAt(timeline, second)
        const seen = game.events.filter((event) => event.at <= second)
        const kills = seen.filter((event) => event.k === "kill")
        expect(frame.event).toBe(seen.at(-1) ?? null)
        expect(frame.score).toEqual([0, 1].map((side) => kills.filter((kill) => kill.side === side).length))
        if (frame.banner) expect(highlights(seen)).toContainEqual(frame.banner)
      }),
    )
  })

  test("every highlight is on the banner at the moment it happens", () => {
    const moments = stories.flatMap(({ game, timeline }) =>
      highlights(game.events).map((highlight) => ({ highlight, frame: frameAt(timeline, highlight.at) })),
    )
    expect(moments.length).toBeGreaterThan(20)
    for (const { highlight, frame } of moments) expect(frame.banner).toEqual(highlight)
  })

  test("the clock shows whole minutes and seconds", () => {
    const { timeline } = story(0)
    expect([0, 59.9, 60, 605].map((second) => frameAt(timeline, second).clock)).toEqual([
      "00:00",
      "00:59",
      "01:00",
      "10:05",
    ])
  })

  test("seconds below 0 and beyond the end clamp to the first and last frame", () => {
    for (const { game, timeline } of stories.slice(0, 20)) {
      expect(frameAt(timeline, -1)).toEqual(frameAt(timeline, 0))
      expect(frameAt(timeline, Number.NEGATIVE_INFINITY)).toEqual(frameAt(timeline, 0))
      expect(frameAt(timeline, game.seconds + 0.01)).toEqual(frameAt(timeline, game.seconds))
      expect(frameAt(timeline, Number.POSITIVE_INFINITY)).toEqual(frameAt(timeline, game.seconds))
    }
  })

  test("seeking gives the same frame as playing up to it", async () => {
    await fc.assert(
      fc.property(fc.nat(GAMES - 1), fc.double({ min: 0, max: 1, noNaN: true }), (i, part) => {
        const { game } = story(i)
        const parts = { seed: "season", seriesId: `w1-${i}` }
        const target = part * game.seconds
        const played = buildTimeline(game, parts)
        for (let second = 0; second < target; second += 7.3) frameAt(played, second)
        expect(frameAt(played, target)).toEqual(frameAt(buildTimeline(game, parts), target))
      }),
      { numRuns: 30 },
    )
  })
})

describe("markers", () => {
  test("stay on the map and at least 6 units apart in every game", () => {
    let least = Number.POSITIVE_INFINITY
    let low = 100
    let high = 0
    for (const { game, timeline } of stories) {
      for (let second = 0; second <= game.seconds; second += 0.34) {
        const { markers } = frameAt(timeline, second)
        least = Math.min(least, closest(markers))
        for (const { x, y } of markers) {
          low = Math.min(low, x, y)
          high = Math.max(high, x, y)
        }
      }
    }
    expect(least).toBeGreaterThanOrEqual(SPACING)
    expect(low).toBeGreaterThanOrEqual(0)
    expect(high).toBeLessThanOrEqual(100)
  }, 30_000)

  test("never jump, except when a dead player reappears at base", () => {
    let perSecond = 0
    let perFrame = 0
    for (const { game, timeline } of stories.slice(0, 60)) {
      const recent: Frame[] = []
      for (let tick = 0; tick <= game.seconds * FRAMES_PER_SECOND; tick++) {
        const frame = frameAt(timeline, tick / FRAMES_PER_SECOND)
        const secondAgo = recent[tick % FRAMES_PER_SECOND]
        const before = recent[(tick + FRAMES_PER_SECOND - 1) % FRAMES_PER_SECOND]
        frame.markers.forEach((marker, i) => {
          const old = secondAgo?.markers[i]
          const previous = before?.markers[i]
          if (old && !(old.faded && !marker.faded)) perSecond = Math.max(perSecond, distance(old, marker))
          if (previous && !(previous.faded && !marker.faded)) perFrame = Math.max(perFrame, distance(previous, marker))
        })
        recent[tick % FRAMES_PER_SECOND] = frame
      }
    }
    expect(perSecond).toBeLessThanOrEqual(LARGEST_MOVE_PER_SECOND)
    expect(perFrame).toBeLessThanOrEqual(1)
  }, 30_000)

  test("keep the same order, so a caller can address them by index", () => {
    const { markers } = frameAt(story(0).timeline, 300)
    expect(markers.map(({ side, role }) => [side, role])).toEqual([0, 1].flatMap((s) => ROLES.map((role) => [s, role])))
  })

  test("start at their anchors", () => {
    expect(frameAt(story(0).timeline, 0).markers.map(({ x, y }) => [x, y])).toEqual([
      [12, 34],
      [34, 62],
      [44, 56],
      [62, 90],
      [54, 84],
      [34, 12],
      [62, 34],
      [56, 44],
      [90, 62],
      [84, 54],
    ])
  })

  test("a victim fades where it fell for 12 seconds and then reappears at its base", () => {
    for (const { game, timeline } of stories.slice(0, 100)) {
      for (const { at, side, victim } of killsOf(game)) {
        const loser = side === 0 ? 1 : 0
        const seen = (second: number) => markerOf(frameAt(timeline, second), loser, victim)
        const fallen = seen(at)
        expect(seen(at - 0.01).faded).toBe(false)
        expect(fallen.faded).toBe(true)
        expect(seen(at + FADE - 0.01)).toEqual(fallen)
        const back = seen(at + FADE)
        const [x, y] = loser === 0 ? [8, 92] : [92, 8]
        expect(back.faded).toBe(false)
        expect(Math.hypot(back.x - x, back.y - y)).toBeLessThan(8)
      }
    }
  })

  test("everyone alive has gathered in one place when a fight starts", () => {
    let widest = 0
    for (const { game, timeline } of stories) {
      for (const { start } of fightsOf(game)) {
        const { markers } = frameAt(timeline, start)
        for (const a of markers) for (const b of markers) widest = Math.max(widest, distance(a, b))
      }
    }
    expect(widest).toBeLessThan(40)
  })

  test("nobody leaves for a fight earlier than 3 seconds before it", () => {
    for (const { game, timeline } of stories) {
      const start = fightsOf(game)[0]?.start ?? 0
      expect(frameAt(timeline, start - WALK_LEAD).markers).toEqual(frameAt(timeline, 0).markers)
      expect(frameAt(timeline, start - WALK_LEAD + 0.5).markers).not.toEqual(frameAt(timeline, 0).markers)
    }
  })

  test("the side that takes a turtle or a lord stands around it, unless a fight is on", () => {
    let visits = 0
    for (const { game, timeline } of stories) {
      for (const event of game.events) {
        if (event.k !== "turtle" && event.k !== "lord") continue
        if (fightsOf(game).some(({ start, end }) => event.at > start - 10 && event.at < end + 25)) continue
        visits++
        const place = MAP[event.k]
        const near = frameAt(timeline, event.at).markers.filter(({ x, y }) => Math.hypot(x - place.x, y - place.y) < 20)
        const team = near.filter((marker) => marker.side === event.side)
        expect(team.length).toBe(ROLES.length)
      }
    }
    expect(visits).toBeGreaterThan(100)
  })

  test("everyone is back at the anchors when the game ends", () => {
    for (const { game, timeline } of stories) {
      expect(frameAt(timeline, game.seconds).markers).toEqual(frameAt(timeline, 0).markers)
    }
  })

  test("fight places depend on the season seed, the series and the game number", () => {
    const { game } = story(0)
    const start = fightsOf(game)[1]?.start ?? 0
    const place = (parts: { seed: string; seriesId: string }, no = game.no) =>
      frameAt(buildTimeline({ ...game, no }, parts), start).markers
    const base = place({ seed: "season", seriesId: "w1-0" })
    expect(place({ seed: "season", seriesId: "w1-0" })).toEqual(base)
    const varied = Array.from({ length: 8 }, (_, i) => i + 1)
    expect(varied.some((i) => place({ seed: `s${i}`, seriesId: "w1-0" })[0]?.x !== base[0]?.x)).toBe(true)
    expect(varied.some((i) => place({ seed: "season", seriesId: `p1-${i}` })[0]?.x !== base[0]?.x)).toBe(true)
    expect(varied.some((i) => place({ seed: "season", seriesId: "w1-0" }, i)[0]?.x !== base[0]?.x)).toBe(true)
  })
})

describe("playback", () => {
  test("slow motion covers fights with 3 kills on one side, lords and the last fight only", () => {
    for (const { game, timeline } of stories) {
      const fights = fightsOf(game)
      const slow = (second: number) => frameAt(timeline, second).slowMotion
      for (const [i, fight] of fights.entries()) {
        if (fight.most >= 3 || i === fights.length - 1) {
          expect([slow(fight.start), slow(fight.end)]).toEqual([true, true])
        }
      }
      for (const event of game.events) if (event.k === "lord") expect(slow(event.at)).toBe(true)
      const big = fights.filter((fight, i) => fight.most >= 3 || i === fights.length - 1)
      const lords = game.events.filter((event) => event.k === "lord")
      for (const { start, end, most } of fights.slice(0, -1)) {
        const near = (from: number, to: number) => from < end + 20 && to > start - 20
        if (most >= 3 || big.some((f) => near(f.start, f.end)) || lords.some((lord) => near(lord.at, lord.at))) continue
        expect([slow(start), slow(end)]).toEqual([false, false])
      }
    }
  })

  test("runs 60 game seconds per second at 1x, and 0.4 of that in slow motion", () => {
    const { timeline } = story(0)
    expect(frameAt(timeline, 10).slowMotion).toBe(false)
    expect(advance(timeline, { from: 0, elapsedMs: 100, speed: 1 })).toBeCloseTo(6, 9)
    expect(advance(timeline, { from: 0, elapsedMs: 100, speed: 2 })).toBeCloseTo(12, 9)
    expect(advance(timeline, { from: 0, elapsedMs: 100, speed: 4 })).toBeCloseTo(24, 9)
    const { game } = story(0)
    const last = fightsOf(game).at(-1)?.start ?? 0
    expect(advance(timeline, { from: last, elapsedMs: 50, speed: 1 })).toBeCloseTo(last + 1.2, 9)
    expect(advance(timeline, { from: last, elapsedMs: 50, speed: 2 })).toBeCloseTo(last + 2.4, 9)
  })

  test("many small steps end where one large step ends", async () => {
    await fc.assert(
      fc.property(
        fc.nat(GAMES - 1),
        fc.constantFrom(1 as const, 2 as const, 4 as const),
        fc.array(fc.integer({ min: 0, max: 900 }), { minLength: 1, maxLength: 40 }),
        (i, speed, steps) => {
          const { timeline } = story(i)
          const total = steps.reduce((sum, step) => sum + step, 0)
          const stepped = steps.reduce((from, elapsedMs) => advance(timeline, { from, elapsedMs, speed }), 0)
          expect(stepped).toBeCloseTo(advance(timeline, { from: 0, elapsedMs: total, speed }), 6)
        },
      ),
    )
  })

  test("stops at the end and never runs backwards", () => {
    const { game, timeline } = story(0)
    expect(advance(timeline, { from: 0, elapsedMs: 3_600_000, speed: 1 })).toBe(game.seconds)
    expect(advance(timeline, { from: game.seconds + 5, elapsedMs: 16, speed: 1 })).toBe(game.seconds)
    expect(advance(timeline, { from: 100, elapsedMs: -50, speed: 4 })).toBe(100)
    expect(advance(timeline, { from: -5, elapsedMs: 0, speed: 4 })).toBe(0)
  })

  test("an average game takes about 20 seconds at 1x", () => {
    const lengths = stories.map(({ game, timeline }) => {
      let ms = 0
      for (let second = 0; second < game.seconds; ms += 50)
        second = advance(timeline, { from: second, elapsedMs: 50, speed: 1 })
      return ms / 1000
    })
    const average = lengths.reduce((sum, length) => sum + length, 0) / lengths.length
    expect(average).toBeGreaterThan(17)
    expect(average).toBeLessThan(23)
  })
})

describe("needsBroadcast", () => {
  const { game } = story(0)
  const lineup = { EXP: "a", JGL: "b", MID: "c", GOLD: "d", ROAM: "e" }
  const quiet: SeriesResult = {
    id: "w1-0",
    stageId: "w1",
    teamIds: ["me", "other"],
    ovr10: [850, 850],
    lineups: [lineup, lineup],
    bestOf: 3,
    games: [game, game],
    winner: 0,
  }

  test.each<[string, Partial<SeriesResult>, boolean]>([
    ["a short regular series between equals", {}, false],
    ["the last possible game of a Bo3", { games: [game, game, game] }, true],
    ["three games of a Bo5", { bestOf: 5, games: [game, game, game] }, false],
    ["a win by a side 30 lower", { ovr10: [820, 850] }, true],
    ["a win by a side 29 lower", { ovr10: [821, 850] }, false],
    ["a win by side 1, 30 lower", { ovr10: [850, 820], winner: 1 }, true],
    ["a win by the favourite", { ovr10: [850, 800] }, false],
    ["a playoff series of the player", { stageId: "p2" }, true],
    ["an event series of the player as side 1", { stageId: "e1", teamIds: ["other", "me"] }, true],
    ["a playoff series of two other teams", { stageId: "p2", teamIds: ["one", "other"] }, false],
  ])("%s", (_, change, expected) => {
    expect(needsBroadcast({ ...quiet, ...change })).toBe(expected)
  })
})
