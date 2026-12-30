import { expect, test } from "vitest"
import { matchName, seriesName, stageName } from "./stages.ts"

const SERIES = [
  ...["p1-0", "p1-1", "p2-0", "p2-1", "p3-0", "p3-1", "p4-0", "p5-0"],
  ...["e1-0", "e1-1", "e1-2", "e1-3", "e2-0", "e2-1", "e2-2", "e2-3", "e3-0", "e3-1", "e4-0", "e4-1", "e5-0", "e6-0"],
]

test("no stage with two kinds of series is named after one of them", () => {
  for (const stageId of new Set(SERIES.map((id) => id.split("-")[0] ?? ""))) {
    const kinds = new Set(SERIES.filter((id) => id.startsWith(`${stageId}-`)).map(seriesName))
    if (kinds.size > 1) expect(stageName(stageId)).toMatch(/ babak \d$/)
  }
})

test("every series has a name of its own kind, and a match says both", () => {
  expect(SERIES.filter((id) => seriesName(id) === id)).toEqual([])
  expect(matchName("p3-1")).toBe("Playoff babak 3 \u00b7 Semifinal bawah")
  expect(matchName("e4-1")).toBe("Purnama babak 4 \u00b7 Semifinal bawah")
  expect([matchName("w3-0"), matchName("p5-0"), matchName("e6-0")]).toEqual([
    "Pekan 3",
    "Grand final playoff",
    "Grand final Purnama",
  ])
})
