import { readFileSync } from "node:fs"
import type { Catalog } from "@moonrise/engine"
import { expect, test } from "vitest"
import { ui } from "./copy/id/ui.ts"
import { seasonStrengths } from "./league-strength.ts"

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)

/** Gives every starter of a team a rating shift, inside the valid rating range. */
function shifted(source: Catalog, teamIds: readonly string[], delta: number): Catalog {
  const ids = new Set(teamIds)
  return {
    ...source,
    teams: source.teams.map((team) =>
      ids.has(team.id)
        ? { ...team, players: team.players.map((p) => (p.starter ? { ...p, rating: p.rating + delta } : p)) }
        : team,
    ),
  }
}

test("the sample leagues get labels that match their strongest four teams", () => {
  expect(seasonStrengths(catalog)).toEqual({
    s1: "typical",
    s2: "lighter",
    s3: "heavier",
    s4: "typical",
  })
})

test("labels never show a rating, a budget or a number", () => {
  const labels = Object.values(seasonStrengths(catalog)).map((key) => ui.seasonStrength[key])
  expect(labels.length).toBe(catalog.seasons.length)
  for (const text of labels) expect(text).not.toMatch(/\d/)
  for (const key of ["lighter", "typical", "heavier"] as const) {
    expect(ui.seasonStrength.sentence[key]).not.toMatch(/\d/)
  }
})

test("making a season's strongest teams weaker moves it towards lighter, never heavier", () => {
  const before = seasonStrengths(catalog)
  const target = catalog.seasons[0]
  if (!target) throw new Error("no season")
  const after = seasonStrengths(shifted(catalog, target.teamIds, -6))
  const order = ["lighter", "typical", "heavier"]
  expect(order.indexOf(after[target.id] ?? "typical")).toBeLessThanOrEqual(
    order.indexOf(before[target.id] ?? "typical"),
  )
  expect(after[target.id]).not.toBe("typical")
})

test("a season with fewer than four teams is compared on all of them", () => {
  const small: Catalog = {
    ...catalog,
    seasons: catalog.seasons.slice(0, 2).map((season, i) => ({ ...season, teamIds: season.teamIds.slice(0, i + 1) })),
  }
  const labels = seasonStrengths(small)
  expect(Object.keys(labels).sort()).toEqual(small.seasons.map(({ id }) => id).sort())
})

test("a catalog with no teams in its seasons gets an empty mapping", () => {
  const empty: Catalog = {
    ...catalog,
    seasons: catalog.seasons.map((season) => ({ ...season, teamIds: [] })),
  }
  expect(seasonStrengths(empty)).toEqual({})
})
