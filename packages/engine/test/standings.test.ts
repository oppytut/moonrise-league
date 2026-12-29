import * as fc from "fast-check"
import { expect, test } from "vitest"
import { stream } from "../src/random.ts"
import { rankTeams, type TableResult } from "../src/standings.ts"

function series(a: string, b: string, winsA: number, winsB: number): TableResult {
  const winner = winsA > winsB ? 0 : 1
  const loser = winner === 0 ? 1 : 0
  const lost = Math.min(winsA, winsB)
  const games = [...Array.from({ length: lost }, () => loser), winner, winner].map(
    (side) => ({ winner: side }) as const,
  )
  return { teamIds: [a, b], winner, games: games as TableResult["games"] }
}

const brief = (results: readonly TableResult[], teams: readonly string[], seed = "moonrise") =>
  rankTeams(results, teams, seed).map((row) => `${row.teamId} ${row.won}-${row.lost} ${row.gameDiff} ${row.decidedBy}`)

function byDraw(teams: readonly string[], seed: string): string[] {
  const draw = (id: string) => stream(seed, "tie", id).next()
  return [...teams].sort((a, b) => draw(a) - draw(b))
}

test("wins come first, then game difference, then the series between two tied teams", () => {
  const results = [series("a", "b", 2, 1), series("a", "c", 1, 2), series("b", "d", 2, 1)]
  expect(brief(results, ["d", "c", "b", "a"])).toEqual([
    "c 1-0 1 games",
    "a 1-1 0 games",
    "b 1-1 0 headToHead",
    "d 0-1 -1 wins",
  ])
})

test("one win each between two tied teams is decided by their games", () => {
  const results = [
    series("a", "b", 2, 0),
    series("b", "a", 2, 1),
    series("a", "d", 2, 1),
    series("d", "a", 2, 0),
    series("b", "e", 2, 0),
    series("e", "b", 2, 1),
  ]
  expect(brief(results, ["e", "d", "b", "a"])).toEqual([
    "a 2-2 0 headToHeadGames",
    "b 2-2 0 headToHeadGames",
    "d 1-1 1 wins",
    "e 1-1 -1 games",
  ])
})

test("a three-way circle is decided by the games inside the circle", () => {
  const results = [
    series("a", "b", 2, 0),
    series("b", "c", 2, 1),
    series("c", "a", 2, 1),
    series("a", "d", 2, 1),
    series("d", "a", 2, 0),
    series("b", "d", 2, 0),
    series("d", "b", 2, 1),
    series("c", "d", 2, 1),
    series("d", "c", 2, 1),
  ]
  expect(brief(results, ["a", "b", "c", "d"])).toEqual([
    "d 3-3 0 wins",
    "a 2-2 0 wins",
    "c 2-2 0 headToHeadGames",
    "b 2-2 0 headToHeadGames",
  ])
})

test("after a split only the teams still tied are compared", () => {
  const results = [
    ...[series("a", "b", 2, 0), series("a", "c", 2, 1), series("b", "c", 2, 1), series("c", "b", 2, 1)],
    ...[series("a", "d", 2, 1), series("d", "a", 2, 0), series("d", "a", 2, 0)],
    ...[series("b", "d", 2, 0), series("b", "d", 2, 0), series("d", "b", 2, 0)],
    ...[series("c", "d", 2, 0), series("c", "d", 2, 0), series("d", "c", 2, 1), series("d", "c", 2, 0)],
  ]
  const table = rankTeams(results, ["a", "b", "c", "d"], "moonrise")
  expect(table.map((row) => row.teamId)).toEqual(["d", "a", ...byDraw(["b", "c"], "moonrise")])
  expect(table.map((row) => row.decidedBy)).toEqual(["wins", "wins", "headToHead", "draw"])
})

test("a full tie is broken by the lower draw", () => {
  const results = [series("a", "b", 2, 0), series("b", "c", 2, 0), series("c", "a", 2, 0)]
  const seeds = ["s1", "s2", "s3", "s4", "s5", "s6"]
  for (const seed of seeds) {
    const table = rankTeams(results, ["a", "b", "c"], seed)
    expect(table.map((row) => row.teamId)).toEqual(byDraw(["a", "b", "c"], seed))
    expect(table.map((row) => row.decidedBy)).toEqual(["draw", "draw", "draw"])
  }
  expect(new Set(seeds.map((seed) => byDraw(["a", "b", "c"], seed)[0])).size).toBeGreaterThan(1)
})

test("a table without results lists every team", () => {
  const table = rankTeams([], ["a", "me", "b"], "moonrise")
  expect(table.map((row) => row.teamId)).toEqual(byDraw(["a", "b", "me"], "moonrise"))
  expect(table.every((row) => row.won === 0 && row.lost === 0 && row.gameDiff === 0)).toBe(true)
})

test("the order of teams and results never changes the table", async () => {
  const teams = ["a", "b", "c", "d", "me"]
  const score = fc.constantFrom([2, 0], [2, 1], [1, 2], [0, 2])
  const resultArb = fc
    .tuple(fc.shuffledSubarray(teams, { minLength: 2, maxLength: 2 }), score)
    .map(([[a = "", b = ""], [x = 0, y = 0]]) => series(a, b, x, y))
  const caseArb = fc.array(resultArb, { maxLength: 20 }).chain((results) =>
    fc.record({
      results: fc.constant(results),
      mixed: fc.shuffledSubarray(results, { minLength: results.length }),
      order: fc.shuffledSubarray(teams, { minLength: teams.length }),
    }),
  )
  await fc.assert(
    fc.property(caseArb, ({ results, mixed, order }) => {
      const table = rankTeams(results, teams, "moonrise")
      expect(rankTeams(mixed, order, "moonrise")).toEqual(table)
      expect(table.map((row) => row.teamId).sort()).toEqual([...teams].sort())
      expect(table.every((row, i) => row.won <= (table[i - 1]?.won ?? Number.POSITIVE_INFINITY))).toBe(true)
    }),
    { seed: 20261229, numRuns: 300 },
  )
})
