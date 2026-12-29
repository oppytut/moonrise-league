import * as fc from "fast-check"
import { expect, test } from "vitest"
import { EngineError } from "../src/errors.ts"
import {
  doubleElimination8,
  type FormatProgress,
  leaguePlayoffs,
  type ScheduledSeries,
  type SeriesOutcome,
} from "../src/formats.ts"
import type { SeriesResult } from "../src/types.ts"

type Format = (seeds: readonly string[], results: readonly SeriesOutcome[]) => FormatProgress
type Side = 0 | 1

const RUNS = { seed: 20261229, numRuns: 1000 }
const TABLE = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9"]
const EVENT = ["champ", "runner", "i1", "i2", "i3", "i4", "i5", "i6"]
const sideArb = fc.constantFrom<Side>(0, 1)

function won({ id, teamIds, bestOf }: ScheduledSeries, winner: Side): SeriesOutcome {
  return { id, teamIds, bestOf, winner }
}

function playAll(format: Format, seeds: readonly string[], pick: (series: ScheduledSeries, nth: number) => Side) {
  const results: SeriesOutcome[] = []
  const stages: string[] = []
  let progress = format(seeds, results)
  while (progress.next.length > 0) {
    if (stages.length === 10) throw new Error("the format does not finish")
    stages.push([...new Set(progress.next.map((series) => series.stageId))].join("+"))
    for (const series of progress.next) results.push(won(series, pick(series, results.length)))
    progress = format(seeds, results)
  }
  return { results, stages, places: progress.places }
}

function describe(results: readonly SeriesOutcome[]): string[] {
  return results.map(({ id, teamIds, bestOf }) => `${id} ${teamIds.join(" v ")} Bo${bestOf}`)
}

function thrown(action: () => unknown): unknown {
  try {
    action()
  } catch (error) {
    return error
  }
  throw new Error("expected the action to throw")
}

function expectCode(action: () => unknown, code: EngineError["code"]): void {
  const error = thrown(action)
  expect(error).toBeInstanceOf(EngineError)
  expect(error).toMatchObject({ code })
}

test("playoffs start with #3 v #6 and #4 v #5 and keep the table rank of the other teams", () => {
  expect(leaguePlayoffs(TABLE, [])).toEqual({
    next: [
      { id: "p1-0", stageId: "p1", index: 0, teamIds: ["t3", "t6"], bestOf: 5 },
      { id: "p1-1", stageId: "p1", index: 1, teamIds: ["t4", "t5"], bestOf: 5 },
    ],
    places: { t7: [7, 7], t8: [8, 8], t9: [9, 9] },
  })
})

test("playoffs follow the contract when the first named team always wins", () => {
  const { results, places } = playAll(leaguePlayoffs, TABLE.slice(0, 6), () => 0)
  expect(describe(results)).toEqual([
    "p1-0 t3 v t6 Bo5",
    "p1-1 t4 v t5 Bo5",
    "p2-0 t1 v t4 Bo5",
    "p2-1 t2 v t3 Bo5",
    "p3-0 t1 v t2 Bo5",
    "p3-1 t4 v t3 Bo5",
    "p4-0 t2 v t4 Bo7",
    "p5-0 t1 v t2 Bo7",
  ])
  expect(places).toEqual({ t1: [1, 1], t2: [2, 2], t4: [3, 3], t3: [4, 4], t5: [5, 6], t6: [5, 6] })
})

test("playoffs follow the contract when the second named team always wins", () => {
  const { results, places } = playAll(leaguePlayoffs, TABLE.slice(0, 6), () => 1)
  expect(describe(results)).toEqual([
    "p1-0 t3 v t6 Bo5",
    "p1-1 t4 v t5 Bo5",
    "p2-0 t1 v t5 Bo5",
    "p2-1 t2 v t6 Bo5",
    "p3-0 t5 v t6 Bo5",
    "p3-1 t1 v t2 Bo5",
    "p4-0 t5 v t2 Bo7",
    "p5-0 t6 v t2 Bo7",
  ])
  expect(places).toEqual({ t2: [1, 1], t6: [2, 2], t5: [3, 3], t1: [4, 4], t3: [5, 6], t4: [5, 6] })
})

test("the event follows the contract when the first named team always wins", () => {
  const { results, places } = playAll(doubleElimination8, EVENT, () => 0)
  expect(describe(results)).toEqual([
    "e1-0 champ v i1 Bo5",
    "e1-1 i2 v i3 Bo5",
    "e1-2 runner v i4 Bo5",
    "e1-3 i5 v i6 Bo5",
    "e2-0 champ v i2 Bo5",
    "e2-1 runner v i5 Bo5",
    "e2-2 i1 v i3 Bo5",
    "e2-3 i4 v i6 Bo5",
    "e3-0 i1 v i5 Bo5",
    "e3-1 i4 v i2 Bo5",
    "e4-0 champ v runner Bo5",
    "e4-1 i1 v i4 Bo5",
    "e5-0 runner v i1 Bo5",
    "e6-0 champ v runner Bo7",
  ])
  expect(places).toEqual({
    champ: [1, 1],
    runner: [2, 2],
    i1: [3, 3],
    i4: [4, 4],
    i5: [5, 6],
    i2: [5, 6],
    i3: [7, 8],
    i6: [7, 8],
  })
})

test("the event follows the contract when the second named team always wins", () => {
  const { results, places } = playAll(doubleElimination8, EVENT, () => 1)
  expect(describe(results)).toEqual([
    "e1-0 champ v i1 Bo5",
    "e1-1 i2 v i3 Bo5",
    "e1-2 runner v i4 Bo5",
    "e1-3 i5 v i6 Bo5",
    "e2-0 i1 v i3 Bo5",
    "e2-1 i4 v i6 Bo5",
    "e2-2 champ v i2 Bo5",
    "e2-3 runner v i5 Bo5",
    "e3-0 i2 v i4 Bo5",
    "e3-1 i5 v i1 Bo5",
    "e4-0 i3 v i6 Bo5",
    "e4-1 i4 v i1 Bo5",
    "e5-0 i3 v i1 Bo5",
    "e6-0 i6 v i1 Bo7",
  ])
  expect(places).toEqual({
    i1: [1, 1],
    i6: [2, 2],
    i3: [3, 3],
    i4: [4, 4],
    i2: [5, 6],
    i5: [5, 6],
    champ: [7, 8],
    runner: [7, 8],
  })
})

test("playoffs with random winners finish in five stages and place every team once", async () => {
  const winnersArb = fc.array(sideArb, { minLength: 8, maxLength: 8 })
  await fc.assert(
    fc.property(fc.integer({ min: 6, max: 9 }), winnersArb, (size, winners) => {
      const seeds = TABLE.slice(0, size)
      const { results, stages, places } = playAll(leaguePlayoffs, seeds, (_, nth) => winners[nth] ?? 0)
      expect(stages).toEqual(["p1", "p2", "p3", "p4", "p5"])
      expect(results).toHaveLength(8)
      expect(Object.keys(places).sort()).toEqual(seeds)
      const expected = ["1-1", "2-2", "3-3", "4-4", "5-6", "5-6", "7-7", "8-8", "9-9"].slice(0, size)
      expect(
        Object.values(places)
          .map((place) => place.join("-"))
          .sort(),
      ).toEqual(expected)
    }),
    RUNS,
  )
})

test("the event with random winners finishes in six stages, places every team once and gives everyone two lives", async () => {
  const winnersArb = fc.array(sideArb, { minLength: 14, maxLength: 14 })
  await fc.assert(
    fc.property(winnersArb, (winners) => {
      const { results, stages, places } = playAll(doubleElimination8, EVENT, (_, nth) => winners[nth] ?? 0)
      expect(stages).toEqual(["e1", "e2", "e3", "e4", "e5", "e6"])
      expect(results).toHaveLength(14)
      expect(Object.keys(places).sort()).toEqual([...EVENT].sort())
      expect(
        Object.values(places)
          .map((place) => place.join("-"))
          .sort(),
      ).toEqual(["1-1", "2-2", "3-3", "4-4", "5-6", "5-6", "7-8", "7-8"])
      for (const [team, [best]] of Object.entries(places)) {
        const losses = results.filter(({ teamIds, winner }) => teamIds[winner === 0 ? 1 : 0] === team).length
        if (best > 2) expect(losses).toBe(2)
        else expect(losses).toBeLessThanOrEqual(best)
      }
    }),
    RUNS,
  )
})

test("over all 16384 event brackets the league finalists meet only from the lower bracket or the upper final on", () => {
  const meetings = new Set<string>()
  let finished = 0
  const explore = (results: readonly SeriesOutcome[]): void => {
    const { next } = doubleElimination8(EVENT, results)
    if (next.length === 0) {
      finished++
      return
    }
    for (const { id, teamIds } of next) if (teamIds.includes("champ") && teamIds.includes("runner")) meetings.add(id)
    for (let bits = 0; bits < 1 << next.length; bits++)
      explore([...results, ...next.map((series, i) => won(series, (bits >> i) & 1 ? 1 : 0))])
  }
  explore([])
  expect(finished).toBe(16384)
  expect([...meetings].sort()).toEqual(["e3-0", "e3-1", "e4-0", "e4-1", "e5-0", "e6-0"])
})

test("a half-played stage returns its open series and the places that are already final", () => {
  const [first, second] = leaguePlayoffs(TABLE.slice(0, 6), []).next
  if (first === undefined || second === undefined) throw new Error("p1 has two series")
  expect(leaguePlayoffs(TABLE.slice(0, 6), [won(second, 0)])).toEqual({ next: [first], places: { t5: [5, 6] } })
})

test("a complete SeriesResult is accepted as an outcome", () => {
  const lineup = { EXP: "a", JGL: "b", MID: "c", GOLD: "d", ROAM: "e" }
  const result: SeriesResult = {
    id: "p1-0",
    stageId: "p1",
    teamIds: ["t3", "t6"],
    ovr10: [850, 840],
    lineups: [lineup, lineup],
    bestOf: 5,
    games: [],
    winner: 1,
  }
  expect(leaguePlayoffs(TABLE.slice(0, 6), [result]).places).toEqual({ t3: [5, 6] })
})

const p10: SeriesOutcome = { id: "p1-0", teamIds: ["t3", "t6"], bestOf: 5, winner: 0 }
const e10: SeriesOutcome = { id: "e1-0", teamIds: ["champ", "i1"], bestOf: 5, winner: 0 }

test.each<[string, Format, readonly string[], readonly SeriesOutcome[]]>([
  ["a series of the regular season", leaguePlayoffs, TABLE, [{ ...p10, id: "w1-0" }]],
  ["an index outside the stage", leaguePlayoffs, TABLE, [{ ...p10, id: "p1-2" }]],
  [
    "a later stage before this one is complete",
    leaguePlayoffs,
    TABLE,
    [p10, { ...p10, id: "p2-1", teamIds: ["t2", "t3"] }],
  ],
  ["other teams", leaguePlayoffs, TABLE, [{ ...p10, teamIds: ["t3", "t5"] }]],
  ["swapped sides", leaguePlayoffs, TABLE, [{ ...p10, teamIds: ["t6", "t3"] }]],
  ["another length", leaguePlayoffs, TABLE, [{ ...p10, bestOf: 7 }]],
  ["a series of the event in the playoffs", leaguePlayoffs, TABLE, [e10]],
  ["a series of the playoffs in the event", doubleElimination8, EVENT, [p10]],
  ["an event series before its stage", doubleElimination8, EVENT, [{ ...e10, id: "e2-0", teamIds: ["champ", "i2"] }]],
])("a result for a series that was not scheduled is illegal: %s", (_, format, seeds, results) => {
  expectCode(() => format(seeds, results), "ILLEGAL_ACTION")
})

test("a second result for the same series is illegal, with the same or the other winner", () => {
  expectCode(() => leaguePlayoffs(TABLE, [p10, p10]), "ILLEGAL_ACTION")
  expectCode(() => leaguePlayoffs(TABLE, [p10, { ...p10, winner: 1 }]), "ILLEGAL_ACTION")
  expectCode(() => doubleElimination8(EVENT, [e10, { ...e10, winner: 1 }]), "ILLEGAL_ACTION")
})

test("any extra result after the last stage is illegal", () => {
  const league = playAll(leaguePlayoffs, TABLE, () => 0).results
  expectCode(() => leaguePlayoffs(TABLE, [...league, { ...p10, id: "p6-0" }]), "ILLEGAL_ACTION")
  const event = playAll(doubleElimination8, EVENT, () => 0).results
  expectCode(() => doubleElimination8(EVENT, [...event, { ...e10, id: "e7-0" }]), "ILLEGAL_ACTION")
})

test("a wrong number of seeds or a repeated team is rejected with BAD_CONFIG", () => {
  expectCode(() => leaguePlayoffs(TABLE.slice(0, 5), []), "BAD_CONFIG")
  expectCode(() => leaguePlayoffs(["t1", "t2", "t3", "t4", "t5", "t1"], []), "BAD_CONFIG")
  expectCode(() => doubleElimination8(EVENT.slice(0, 7), []), "BAD_CONFIG")
  expectCode(() => doubleElimination8([...EVENT, "i7"], []), "BAD_CONFIG")
  expectCode(() => doubleElimination8([...EVENT.slice(0, 7), "champ"], []), "BAD_CONFIG")
})
