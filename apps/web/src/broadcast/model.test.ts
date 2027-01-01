import type { Standing } from "@moonrise/engine"
import { describe, expect, it } from "vitest"
import { rankTeams, type TableResult } from "../../../../packages/engine/src/standings.ts"
import { aheadReason } from "./model.ts"

const table = (...steps: readonly Standing["decidedBy"][]): readonly Standing[] =>
  steps.map((decidedBy, i) => ({ teamId: `t${i}`, won: 0, lost: 0, gameDiff: 0, decidedBy }))

const reasons = (rows: readonly Standing[]) => rows.map((_, i) => aheadReason(rows, i))

describe("aheadReason", () => {
  it("is silent when wins decide every rank", () => {
    expect(reasons(table("wins", "wins", "wins"))).toEqual([null, null, null])
  })

  it.each(["games", "headToHead", "headToHeadGames", "draw"] as const)(
    "gives %s to the team above, not to the one below",
    (step) => {
      expect(reasons(table("wins", "wins", step, "wins"))).toEqual([null, step, null, null])
    },
  )

  it("gives the first team its reason once, although the engine notes it on both rows", () => {
    expect(reasons(table("draw", "draw", "wins"))).toEqual(["draw", null, null])
  })

  it("never gives the last team a reason", () => {
    expect(reasons(table("wins", "wins", "games"))).toEqual([null, "games", null])
    expect(reasons(table("wins"))).toEqual([null])
    expect(reasons([])).toEqual([])
  })

  it("names the better game difference in a table ranked by the engine", () => {
    const series = (home: string, away: string, games: readonly (0 | 1)[]): TableResult => ({
      teamIds: [home, away],
      winner: 0,
      games: games.map((winner) => ({ winner })),
    })
    const rows = rankTeams([series("a", "c", [0, 1, 0]), series("b", "c", [0, 0])], ["a", "b", "c"], "seed")
    expect(rows.map(({ teamId }) => teamId)).toEqual(["b", "a", "c"])
    expect(reasons(rows)).toEqual(["games", null, null])
  })
})
