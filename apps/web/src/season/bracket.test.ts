import { readFileSync } from "node:fs"
import type { Catalog } from "@moonrise/engine"
import { describe, expect, test } from "vitest"
import { randomRun } from "../../../../packages/engine/test/random-run.ts"
import { bracketRounds } from "./bracket.ts"
import { myShort } from "./names.ts"

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)
const run = randomRun("normal", "bracket", catalog)
const seriesOf = (prefix: string) => run.state.series.filter(({ stageId }) => stageId.startsWith(prefix))
const matches = (rounds: ReturnType<typeof bracketRounds>) => rounds.flatMap((round) => round.matches)

describe("the bracket", () => {
  test("draws every series of a finished playoff and event, with their scores", () => {
    for (const [kind, prefix] of [
      ["playoffs", "p"],
      ["event", "e"],
    ] as const) {
      const played = seriesOf(prefix)
      const drawn = matches(bracketRounds(kind, played, []))

      expect(drawn.map(({ id }) => id).sort()).toEqual(played.map(({ id }) => id).sort())
      expect(drawn.every((match) => match.status === "played")).toBe(true)
      expect(drawn.every((match) => match.sides.some((side) => side.isWinner && side.wins !== null))).toBe(true)
    }
  })

  test("gives no score of the next stage and nothing of the stages after it", () => {
    const playoffs = seriesOf("p")
    const watched = playoffs.filter(({ stageId }) => stageId === "p1")
    const next = playoffs.filter(({ stageId }) => stageId === "p2")

    const drawn = matches(bracketRounds("playoffs", watched, next))
    const later = drawn.filter((match) => match.status === "later")

    expect(drawn.filter((match) => match.status === "next").map(({ id }) => id)).toEqual(["p2-0", "p2-1"])
    expect(
      drawn.filter((match) => match.status === "next").flatMap(({ sides }) => sides.map(({ wins }) => wins)),
    ).toEqual([null, null, null, null])
    expect(later.map(({ id }) => id)).toEqual(["p3-0", "p3-1", "p4-0", "p5-0"])
    expect(later.flatMap(({ sides }) => sides.map(({ teamId }) => teamId)).every((teamId) => teamId === null)).toBe(
      true,
    )
  })
})

describe("the code of the player's team", () => {
  test("comes from the name, and falls back when the name has too few letters", () => {
    expect([myShort("Rembulan"), myShort("a b"), myShort("!!"), myShort("x")]).toEqual(["REMB", "AB", "KAMU", "KAMU"])
  })
})
