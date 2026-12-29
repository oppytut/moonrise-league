import { expect, test } from "vitest"
import { stream } from "../src/random.ts"
import { budgetLeft, findPlayer, findTeam, leagueTeams, turnWheel } from "../src/roster.ts"
import { type Catalog, ROLES, type TeamSeason } from "../src/types.ts"

function team(id: string, rating: number): TeamSeason {
  const players = ROLES.map((role) => ({
    ...{ id: `${id}-${role}`, personId: `p-${id}-${role}`, name: id, teamId: id },
    ...{ role, alt: [], rating, starter: true },
  }))
  const coach = { id: `c-${id}`, personId: `pc-${id}`, name: id, teamId: id, skill: null }
  return { id, orgId: id, seasonId: "s", name: id, short: "TST", region: "ID", record: null, players, coach }
}

const season = (id: string, teamIds: readonly string[]) => ({
  ...{ id, leagueId: "l", number: 1, year: 2026, teamIds },
  event: { name: "e", format: "de8" as const, inviteeIds: ["guest"] },
})
const catalog: Catalog = {
  ...{ schema: 1, version: "t", kind: "sample", leagues: [{ id: "l", name: "l" }] },
  seasons: [season("s2", ["d", "c"]), season("s1", ["b", "a"])],
  teams: [team("guest", 95), team("a", 78), team("b", 80), team("c", 85), team("d", 87)],
}
const teams = leagueTeams(catalog)
const EMPTY = { EXP: null, JGL: null, MID: null, GOLD: null, ROAM: null, SUB: null }

test("the wheel holds league teams in catalog order, without invited ones", () => {
  expect(teams.map((entry) => entry.id)).toEqual(["d", "c", "b", "a"])
})

test("lookups find entries and reject unknown ids", () => {
  expect(findTeam(catalog, "guest").id).toBe("guest")
  expect(findPlayer(catalog, "b-MID").rating).toBe(80)
  expect(() => findTeam(catalog, "x")).toThrow(RangeError)
  expect(() => findPlayer(catalog, "x")).toThrow(RangeError)
})

test("the budget is 40 minus the prices on the team", () => {
  expect(budgetLeft(EMPTY, catalog)).toBe(40)
  expect(budgetLeft({ ...EMPTY, EXP: "a-EXP", SUB: "d-MID", MID: "c-MID" }, catalog)).toBe(40 - 1 - 7 - 5)
})

test("draw n depends on the seed, the topic and n only", () => {
  for (let n = 0; n < 20; n++) {
    const expected = teams[stream("seed", "wheel", n).int(4)]?.id
    expect(turnWheel("seed", "wheel", n, teams, () => true)).toEqual({ teamId: expected, next: n + 1 })
  }
})

test("a team without a legal pick is skipped and uses up its draw", () => {
  const draws = Array.from({ length: 60 }, (_, n) => teams[stream("seed", "mid", n).int(4)]?.id)
  const at = draws.indexOf("a", 5)
  expect(turnWheel("seed", "mid", 5, teams, (entry) => entry.id === "a")).toEqual({ teamId: "a", next: at + 1 })
})

test("after 200 skips the next draw is made among the teams that remain", () => {
  const many = [...Array.from({ length: 100000 }, () => team("x", 70)), team("y", 70), team("z", 70)]
  const allowed = (entry: TeamSeason) => entry.id !== "x"
  const expected = ["y", "z"][stream("seed", "wheel", 203).int(2)]
  expect(turnWheel("seed", "wheel", 3, many, allowed)).toEqual({ teamId: expected, next: 204 })
})

test("a wheel without any legal pick is an error", () => {
  expect(() => turnWheel("seed", "wheel", 0, teams, () => false)).toThrow(
    expect.objectContaining({ code: "NO_LEGAL_ROSTER" }),
  )
})
