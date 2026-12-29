import { expect, test } from "vitest"
import { stream } from "../src/random.ts"
import { foldStats, highlights, mvpOf, mvpScore, type StoryInput, tellGame } from "../src/story.ts"
import { type GameEvent, type GameResult, ROLES, type Role } from "../src/types.ts"

type Kill = Extract<GameEvent, { k: "kill" }>
type Side = 0 | 1

const GAMES = 5000
const FIGHT_RANGE = { stomp: [6, 8], normal: [7, 9], close: [9, 12], comeback: [9, 12] } as const
const SECONDS_RANGE = { stomp: [600, 780], normal: [780, 1080], close: [1020, 1380], comeback: [1080, 1500] } as const
const RANK = { kill: 0, turtle: 1, lord: 2, tower: 3, base: 4 } as const

function lineup(rating: (role: Role) => number): Record<Role, number> {
  return { EXP: rating("EXP"), JGL: rating("JGL"), MID: rating("MID"), GOLD: rating("GOLD"), ROAM: rating("ROAM") }
}

function sampleInput(i: number): StoryInput {
  const rng = stream("story-input", i)
  const drawn = () => lineup(() => 76 + rng.int(17))
  return {
    no: 1 + rng.int(7),
    winner: rng.int(2) === 0 ? 0 : 1,
    winPpm: 400000 + rng.int(350000),
    ratings: [drawn(), drawn()],
  }
}

function tell(input: StoryInput, count: number): GameResult[] {
  return Array.from({ length: count }, (_, i) => tellGame(input, stream("story", i)))
}

const stories = Array.from({ length: GAMES }, (_, i) => {
  const input = sampleInput(i)
  return { input, game: tellGame(input, stream("story", i)) }
})
const games = stories.map((story) => story.game)

function killsOf(game: GameResult): Kill[] {
  return game.events.filter((event) => event.k === "kill")
}

function fightsOf(game: GameResult): Kill[][] {
  const fights: Kill[][] = []
  for (const kill of killsOf(game)) {
    const fight = fights[kill.fight] ?? []
    fight.push(kill)
    fights[kill.fight] = fight
  }
  return fights
}

function timesOf(game: GameResult, k: GameEvent["k"]): number[] {
  return game.events.filter((event) => event.k === k).map((event) => event.at)
}

function countBySide(kills: readonly Kill[]): [number, number] {
  return [kills.filter((kill) => kill.side === 0).length, kills.filter((kill) => kill.side === 1).length]
}

function fightWinner(kills: readonly Kill[]): Side {
  const [a, b] = countBySide(kills)
  return a > b ? 0 : 1
}

function gaps(times: readonly number[]): number[] {
  return times.slice(1).map((at, i) => at - (times[i] ?? Number.NaN))
}

function within(value: number | undefined, [min, max]: readonly [number, number]): boolean {
  return value !== undefined && Number.isInteger(value) && value >= min && value <= max
}

function everyWithin(values: readonly number[], range: readonly [number, number]): boolean {
  return values.every((value) => within(value, range))
}

function brokenFightRules(kills: readonly Kill[]): string[] {
  const broken: string[] = []
  const [a, b] = countBySide(kills)
  const few = Math.min(a, b)
  const winner = fightWinner(kills)
  if (a === b) broken.push("a fight has a winner")
  if (Math.max(a, b) > 5) broken.push("one side has at most 5 kills in a fight")
  if (!everyWithin(gaps(kills.map((kill) => kill.at)), [2, 6])) broken.push("kills of one fight are 2-6 s apart")
  if (new Set(kills.map((kill) => `${kill.side}${kill.victim}`)).size !== kills.length)
    broken.push("a victim dies at most once per fight")
  if (kills.some((kill, i) => kill.side !== (i < 2 * few && i % 2 === 0 ? 1 - winner : winner)))
    broken.push("sides take turns, the side with fewer kills first")
  const dead = new Set<string>()
  for (const kill of kills) {
    if (dead.has(`${kill.side}${kill.killer}`)) broken.push("a dead player does not kill")
    dead.add(`${1 - kill.side}${kill.victim}`)
    if (kill.assists.includes(kill.killer)) broken.push("nobody assists their own kill")
    if (new Set(kill.assists).size !== kill.assists.length) broken.push("a player assists a kill at most once")
  }
  return broken
}

function brokenRules(game: GameResult, winner: Side): string[] {
  const broken: string[] = []
  const check = (rule: string, holds: boolean) => {
    if (!holds) broken.push(rule)
  }
  const fights = fightsOf(game)
  const starts = fights.map((fight) => fight[0]?.at ?? Number.NaN)
  const ends = fights.map((fight) => fight.at(-1)?.at ?? Number.NaN)
  const first = starts[0] ?? Number.NaN
  const last = game.seconds - 70
  const turtles = timesOf(game, "turtle")
  const lords = timesOf(game, "lord")
  const towers = game.events.filter((event) => event.k === "tower")

  check("the winner is kept", game.winner === winner)
  check("duration fits the tone", within(game.seconds, SECONDS_RANGE[game.tone]))
  check("fight count fits the tone", within(fights.length, FIGHT_RANGE[game.tone]))
  check(
    "events are sorted by time, then kill, turtle, lord, tower, base",
    game.events.every((event, i) => {
      const before = game.events[i - 1]
      return !before || before.at < event.at || (before.at === event.at && RANK[before.k] < RANK[event.k])
    }),
  )
  check(
    "fights are numbered in order",
    killsOf(game)
      .map((kill) => kill.fight)
      .join() === fights.flatMap((f, i) => f.map(() => i)).join(),
  )
  for (const fight of fights) broken.push(...brokenFightRules(fight))
  check("the first fight has one kill at 50-80 s", fights[0]?.length === 1 && within(first, [50, 80]))
  check("the last fight starts 70 s before the end", starts.at(-1) === last)
  check("the winner takes the last fight", fightWinner(fights.at(-1) ?? []) === winner)
  check(
    "fights are spread evenly",
    starts.every((at, i) => at === first + Math.floor(((last - first) * i) / (fights.length - 1))),
  )
  check(
    "fights do not overlap",
    starts.slice(1).every((at, i) => at > (ends[i] ?? Number.NaN)),
  )
  check("every kill comes before the end", (ends.at(-1) ?? Number.NaN) < game.seconds)
  check("turtles start at 130-150 s", within(turtles[0], [130, 150]))
  check("turtles come every 150-170 s", everyWithin(gaps(turtles), [150, 170]))
  check("turtles run until 480 s", within(turtles.at(-1), [480 - 169, 480]))
  check("lords start at 490-520 s", within(lords[0], [490, 520]))
  check("lords come every 170-200 s", everyWithin(gaps(lords), [170, 200]))
  check("lords run until 30 s before the end", within(lords.at(-1), [game.seconds - 30 - 199, game.seconds - 30]))
  check("the winner takes 2-4 towers", within(towers.length, [2, 4]) && towers.every((tower) => tower.side === winner))
  check(
    "towers fall in the last quarter",
    towers.every((tower) => 4 * tower.at >= 3 * game.seconds && tower.at < game.seconds),
  )
  check("one base falls", timesOf(game, "base").length === 1)
  const final = game.events.at(-1)
  check(
    "the last event is the base for the winner",
    final?.k === "base" && final.at === game.seconds && final.side === winner,
  )
  check("the stored MVP follows from the events", game.mvp === mvpOf(game.events, winner))
  return broken
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function percent<T>(values: readonly T[], matches: (value: T) => boolean): number {
  return (100 * values.filter(matches).length) / values.length
}

function kill(at: number, fight: number, side: Side, killer: Role, victim: Role, assists: readonly Role[] = []): Kill {
  return { k: "kill", at, fight, side, killer, victim, assists }
}

test("5000 stories keep every rule of the contract", () => {
  const broken = stories.flatMap(({ input, game }, i) =>
    brokenRules(game, input.winner).map((rule) => ({ story: i, rule })),
  )
  expect(broken).toEqual([])
})

test("an upset win at the lowest strength still gives valid stories", () => {
  const weakest = lineup(() => 40)
  const strongest = lineup(() => 99)
  const asSide0 = tell({ no: 1, winner: 0, winPpm: 1271, ratings: [weakest, strongest] }, 1000)
  const asSide1 = tell({ no: 1, winner: 1, winPpm: 1271, ratings: [strongest, weakest] }, 1000)
  expect(asSide0.flatMap((game) => brokenRules(game, 0))).toEqual([])
  expect(asSide1.flatMap((game) => brokenRules(game, 1))).toEqual([])
})

test("the same input and stream give the same story, another stream another one", () => {
  const input = sampleInput(7)
  const before = structuredClone(input)
  expect(tellGame(input, stream("story", 7))).toEqual(tellGame(input, stream("story", 7)))
  expect(tellGame(input, stream("story", 7))).not.toEqual(tellGame(input, stream("story", 8)))
  expect(input).toEqual(before)
})

test("a result holds the game number and no totals next to the events", () => {
  const input: StoryInput = { ...sampleInput(0), no: 5 }
  const game = tellGame(input, stream("story", 0))
  expect(game.no).toBe(5)
  expect(Object.keys(game).sort()).toEqual(["events", "mvp", "no", "seconds", "tone", "winner"])
})

test("average kills stay believable", () => {
  const kills = games.map((game) => countBySide(killsOf(game)))
  const winner = average(kills.map((sides, i) => sides[games[i]?.winner ?? 0]))
  const loser = average(kills.map((sides, i) => sides[games[i]?.winner === 0 ? 1 : 0]))
  expect(winner).toBeGreaterThanOrEqual(11)
  expect(winner).toBeLessThanOrEqual(15)
  expect(loser).toBeGreaterThanOrEqual(6)
  expect(loser).toBeLessThanOrEqual(10)
})

test("five-kill fights are rare but real", () => {
  const fives = games.flatMap((game) => highlights(game.events)).filter((moment) => moment.count === 5).length
  expect((100 * fives) / GAMES).toBeGreaterThanOrEqual(0.3)
  expect((100 * fives) / GAMES).toBeLessThanOrEqual(1.2)
})

test.each([
  { winPpm: 499999, stomp: 10, comeback: 15, close: 30, normal: 45 },
  { winPpm: 500000, stomp: 15, comeback: 10, close: 25, normal: 50 },
  { winPpm: 900000, stomp: 35, comeback: 10, close: 25, normal: 30 },
])("a win chance of $winPpm ppm sets how often each tone comes", ({ winPpm, ...shares }) => {
  const told = tell({ ...sampleInput(0), winPpm }, GAMES)
  for (const tone of ["stomp", "comeback", "close", "normal"] as const) {
    const share = percent(told, (game) => game.tone === tone)
    expect(Math.abs(share - shares[tone]), `${tone} ${share}`).toBeLessThan(2)
  }
})

test("kills follow the role weight times the rating above 50, which is never below 1", () => {
  const ratings = lineup((role) => (role === "GOLD" ? 53 : 40))
  const told = tell({ no: 1, winner: 0, winPpm: 500000, ratings: [ratings, ratings] }, GAMES)
  const killers = told.flatMap(fightsOf).map((fight) => fight[0]?.killer)
  const weights = { EXP: 13, JGL: 28, MID: 22, GOLD: 30 * 3, ROAM: 7 }
  for (const role of ROLES) {
    const share = percent(killers, (killer) => killer === role)
    expect(Math.abs(share - (100 * weights[role]) / 160), `${role} ${share}`).toBeLessThan(1)
  }
})

test("assists follow the role chances", () => {
  const chances = { EXP: 45, JGL: 50, MID: 60, GOLD: 40, ROAM: 75 }
  const kills = games.flatMap(killsOf)
  for (const role of ROLES) {
    const share = percent(
      kills.filter((kill) => kill.killer !== role),
      (kill) => kill.assists.includes(role),
    )
    expect(Math.abs(share - chances[role]), `${role} ${share}`).toBeLessThan(1)
  }
})

test("the winner of the last finished fight takes 75% of the turtles and lords", () => {
  const taken = games.flatMap((game) => {
    const fights = fightsOf(game)
    return game.events
      .filter((event) => event.k === "turtle" || event.k === "lord")
      .map((event) => {
        const finished = fights.filter((fight) => (fight.at(-1)?.at ?? Number.NaN) <= event.at)
        return event.side === fightWinner(finished.at(-1) ?? [])
      })
  })
  expect(Math.abs(percent(taken, (won) => won) - 75)).toBeLessThan(1.5)
})

test("foldStats counts kills, deaths and assists per side and role", () => {
  const events: GameEvent[] = [
    kill(60, 0, 0, "JGL", "MID", ["ROAM", "MID"]),
    { k: "turtle", at: 140, side: 1 },
    kill(150, 1, 1, "GOLD", "JGL", ["ROAM"]),
    kill(153, 1, 0, "JGL", "GOLD"),
    { k: "base", at: 700, side: 0 },
  ]
  const none = { kills: 0, deaths: 0, assists: 0 }
  expect(foldStats(events)).toEqual([
    {
      EXP: none,
      JGL: { kills: 2, deaths: 1, assists: 0 },
      MID: { kills: 0, deaths: 0, assists: 1 },
      GOLD: none,
      ROAM: { kills: 0, deaths: 0, assists: 1 },
    },
    {
      EXP: none,
      JGL: none,
      MID: { kills: 0, deaths: 1, assists: 0 },
      GOLD: { kills: 1, deaths: 1, assists: 0 },
      ROAM: { kills: 0, deaths: 0, assists: 1 },
    },
  ])
})

test("highlights lists one moment per player and fight, at the last kill, in order of time", () => {
  const events: GameEvent[] = [
    kill(60, 0, 0, "GOLD", "EXP"),
    kill(200, 1, 0, "JGL", "EXP"),
    kill(203, 1, 1, "GOLD", "EXP"),
    kill(206, 1, 0, "JGL", "MID"),
    kill(209, 1, 1, "GOLD", "JGL"),
    kill(212, 1, 0, "JGL", "GOLD"),
    kill(215, 1, 1, "GOLD", "MID"),
    kill(218, 1, 0, "JGL", "ROAM"),
    kill(300, 2, 0, "GOLD", "EXP"),
    kill(303, 2, 0, "GOLD", "MID"),
    ...ROLES.map((victim, i) => kill(400 + 3 * i, 3, 1, "MID", victim)),
  ]
  expect(highlights(events)).toEqual([
    { side: 1, role: "GOLD", count: 3, at: 215 },
    { side: 0, role: "JGL", count: 4, at: 218 },
    { side: 1, role: "MID", count: 5, at: 412 },
  ])
})

test("mvpScore is 6K + 3A - 4D", () => {
  expect(mvpScore({ kills: 5, assists: 7, deaths: 2 })).toBe(43)
})

test.each<{ readonly why: string; readonly winner: Side; readonly events: readonly GameEvent[]; readonly mvp: Role }>([
  { why: "GOLD wins a tie of all five", winner: 0, events: [], mvp: "GOLD" },
  { why: "JGL comes after GOLD", winner: 0, events: [kill(1, 0, 1, "EXP", "GOLD")], mvp: "JGL" },
  {
    why: "MID comes after JGL",
    winner: 0,
    events: [kill(1, 0, 1, "EXP", "GOLD"), kill(4, 0, 1, "EXP", "JGL")],
    mvp: "MID",
  },
  {
    why: "EXP comes before ROAM",
    winner: 0,
    events: [kill(1, 0, 0, "ROAM", "MID"), kill(4, 0, 0, "EXP", "JGL")],
    mvp: "EXP",
  },
  {
    why: "three assists beat one kill",
    winner: 1,
    events: [
      kill(1, 0, 1, "GOLD", "MID", ["ROAM"]),
      kill(4, 0, 1, "JGL", "EXP", ["ROAM"]),
      kill(7, 0, 1, "MID", "GOLD", ["ROAM"]),
    ],
    mvp: "ROAM",
  },
  {
    why: "the losing side never counts",
    winner: 1,
    events: [kill(1, 0, 0, "MID", "GOLD"), kill(4, 0, 0, "MID", "JGL"), kill(7, 0, 1, "EXP", "MID")],
    mvp: "EXP",
  },
])("mvpOf: $why", ({ winner, events, mvp }) => {
  expect(mvpOf(events, winner)).toBe(mvp)
})
