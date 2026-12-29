import * as fc from "fast-check"
import { expect, test } from "vitest"
import { type Stream, stream } from "../src/random.ts"
import { type PlayedGame, playSeries, winPpm } from "../src/series.ts"
import { WIN_PPM } from "../src/win-table.ts"

function scripted(draws: readonly number[]): Stream {
  let i = 0
  const int = () => draws[i++] ?? Number.NaN
  return { next: int, int, shuffle: (items) => [...items] }
}

const winners = (games: readonly PlayedGame[]) => games.map((game) => game.winner)

test("the committed table equals the formula", () => {
  expect(WIN_PPM).toEqual(Array.from({ length: 401 }, (_, d) => Math.round(1000000 / (1 + Math.exp(-d / 60)))))
  expect(WIN_PPM[0]).toBe(500000)
  expect(WIN_PPM.every((ppm, d) => ppm >= (WIN_PPM[d - 1] ?? 0))).toBe(true)
})

test("winPpm mirrors negative differences and clamps beyond 400", () => {
  expect(winPpm(0)).toBe(500000)
  expect(winPpm(-50)).toBe(1000000 - winPpm(50))
  expect(winPpm(401)).toBe(WIN_PPM[400])
  expect(winPpm(9999)).toBe(WIN_PPM[400])
  expect(winPpm(-9999)).toBe(1000000 - winPpm(400))
  expect(() => winPpm(0.5)).toThrow(RangeError)
})

test("side 0 wins a game when the draw is below its chance", () => {
  const chance = winPpm(50)
  const games = playSeries({ ovr10: [850, 800], bestOf: 3 }, scripted([chance - 1, chance, 0]))
  expect(games).toEqual([
    { winner: 0, winPpm: chance },
    { winner: 1, winPpm: 1000000 - chance },
    { winner: 0, winPpm: chance },
  ])
})

test.each([
  { bestOf: 1, draws: [0], expected: [0] },
  { bestOf: 3, draws: [999999, 999999], expected: [1, 1] },
  { bestOf: 5, draws: [0, 999999, 0, 0], expected: [0, 1, 0, 0] },
  { bestOf: 7, draws: [0, 0, 0, 999999, 999999, 999999, 0], expected: [0, 0, 0, 1, 1, 1, 0] },
] as const)("a best of $bestOf stops at the majority", ({ bestOf, draws, expected }) => {
  expect(winners(playSeries({ ovr10: [800, 800], bestOf }, scripted(draws)))).toEqual(expected)
})

test("a game bonus counts for its own side and game only", () => {
  const draws = [0, 999999, 0]
  const plain = winPpm(0)
  const last = winPpm(20)
  const chances = (gameBonuses10: readonly [readonly number[], readonly number[]]) =>
    playSeries({ ovr10: [800, 800], bestOf: 3, gameBonuses10 }, scripted(draws)).map((game) => game.winPpm)
  expect(chances([[0, 0, 20], []])).toEqual([plain, plain, last])
  expect(chances([[], [0, 0, 20]])).toEqual([plain, plain, 1000000 - last])
})

test("20000 games at +50 land within 1 percentage point of the table", () => {
  let won = 0
  for (let i = 0; i < 20000; i++)
    if (playSeries({ ovr10: [850, 800], bestOf: 1 }, stream("moonrise", "series-test", i))[0]?.winner === 0) won++
  expect(Math.abs(won / 20000 - winPpm(50) / 1000000)).toBeLessThan(0.01)
})

test("every series ends with exactly one side at the majority", async () => {
  const bestOfArb = fc.constantFrom(1, 3, 5, 7)
  const ovrArb = fc.integer({ min: 300, max: 1100 })
  await fc.assert(
    fc.property(fc.nat(), bestOfArb, ovrArb, ovrArb, (n, bestOf, a, b) => {
      const played = winners(playSeries({ ovr10: [a, b], bestOf }, stream("moonrise", n)))
      const needed = (bestOf + 1) / 2
      const last = played.at(-1)
      expect(played.filter((side) => side === last)).toHaveLength(needed)
      expect(played.filter((side) => side !== last).length).toBeLessThan(needed)
    }),
    { seed: 20261229, numRuns: 300 },
  )
})
