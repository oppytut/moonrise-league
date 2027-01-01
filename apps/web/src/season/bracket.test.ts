import { readFileSync } from "node:fs"
import type { Catalog } from "@moonrise/engine"
import { describe, expect, test } from "vitest"
import { randomRun } from "../../../../packages/engine/test/random-run.ts"
import { bracketName, bracketRounds, ORIGINS, originText } from "./bracket.ts"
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

  test("says where every team of a later series comes from, as the engine decides it", () => {
    for (const prefix of ["p", "e"]) {
      const played = seriesOf(prefix)
      const first = `${prefix}1`
      expect(Object.keys(ORIGINS).filter((id) => id.startsWith(prefix))).toEqual(
        played.filter(({ stageId }) => stageId !== first).map(({ id }) => id),
      )
      for (const { id, teamIds } of played.filter(({ stageId }) => stageId !== first)) {
        const comesFrom = ORIGINS[id]?.map((origin) => {
          if (origin.from === "rank") return run.state.table[origin.rank - 1]?.teamId
          const source = played.find((series) => series.id === origin.seriesId)
          const loser = source?.winner === 0 ? 1 : 0
          return source?.teamIds[origin.from === "winner" ? source.winner : loser]
        })
        expect(comesFrom, id).toEqual(teamIds)
      }
    }
  })

  test("names the series a team comes from, with a letter where a round has twins", () => {
    const texts = (id: string) => ORIGINS[id]?.map(originText)

    expect(texts("p2-0")).toEqual(["Peringkat 1 liga", "Pemenang Babak pertama\u00a0B"])
    expect(texts("p4-0")).toEqual(["Yang kalah di Final atas", "Pemenang Semifinal bawah"])
    expect(bracketName("e1-3")).toBe("Perempat final\u00a0D")
    expect(bracketName("e6-0")).toBe("Grand final")
  })
})

describe("the code of the player's team", () => {
  test("comes from the name, and falls back when the name has too few letters", () => {
    expect([myShort("Rembulan"), myShort("a b"), myShort("!!"), myShort("x")]).toEqual(["REMB", "AB", "KAMU", "KAMU"])
  })
})
