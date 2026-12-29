import { describe, expect, test } from "vitest"
import { validateCatalog } from "./index.ts"
import { makeSample } from "./sample/generate.ts"

type Path = readonly (string | number)[]
type Edit = readonly [at: Path, to: unknown]
type Case = readonly [rule: string, path: string, says: RegExp, ...edits: Edit[]]

const sample = makeSample("rules")
const season = sample.seasons[0]
const team = sample.teams[0]
const player = team?.players[0]
const reserve = team?.players.find((entry) => !entry.starter)
if (!season || !team || !player || !reserve) throw new Error("the sample has no first season, team, player or reserve")

const starters = team.players.filter((entry) => entry.starter)
const withReserves = (count: number) => [
  ...starters,
  ...Array.from({ length: count }, (_, i) => ({ ...reserve, id: `extra-${i}`, personId: `extra-person-${i}` })),
]
const spareTeam = (seasonId: string, id: string) => ({
  ...team,
  id,
  seasonId,
  players: team.players.map((entry, i) => ({ ...entry, id: `${id}-${i}`, teamId: id })),
  coach: { ...team.coach, id: `${id}-coach`, teamId: id },
})
const teamsWithCheapPeople = (count: number) => {
  const leagueTeams = new Set(sample.seasons.flatMap((entry) => entry.teamIds))
  const cheap = new Set<string>()
  return sample.teams.map((entry) => ({
    ...entry,
    players: entry.players.map((member) => {
      if (!leagueTeams.has(entry.id) || member.rating > 78) return member
      if (cheap.size < count) cheap.add(member.personId)
      return cheap.has(member.personId) ? member : { ...member, rating: 79 }
    }),
  }))
}
const real = {
  ...sample,
  kind: "real",
  license: "CC-BY-SA-3.0",
  attribution: "Invented source",
  teams: sample.teams.map((entry) => ({ ...entry, sourceUrl: `https://example.org/${entry.id}` })),
}

function edited(value: unknown, at: Path, to: unknown): unknown {
  const [key, ...rest] = at
  if (key === undefined) return to
  if (Array.isArray(value)) return value.map((item: unknown, i) => (i === key ? edited(item, rest, to) : item))
  if (typeof value !== "object" || value === null) throw new Error(`nothing to edit at ${key}`)
  const old: unknown = Object.entries(value).find(([name]) => name === key)?.[1]
  return { ...value, [key]: edited(old, rest, to) }
}

const broken = (edits: readonly Edit[], base: unknown = sample): string =>
  JSON.stringify(
    edits.reduce((value, [at, to]) => edited(value, at, to), base),
    null,
    2,
  )

const problemsOf = (text: string) => {
  const result = validateCatalog(text)
  return result.ok ? [] : result.problems.map(({ path, message }) => ({ path, message }))
}

const cases: readonly Case[] = [
  ["schema version", "schema", /schema must be 1/, [["schema"], 2]],
  ["known kind", "kind", /"sample" or "real"/, [["kind"], "demo"]],
  ["sample license", "license", /CC0-1\.0/, [["license"], "MIT"]],
  ["missing field", "teams[0].region", /./, [["teams", 0, "region"], undefined]],
  ["unknown field", "teams[0].players[0].ratting", /unknown field/, [["teams", 0, "players", 0, "ratting"], 80]],
  ["id pattern", "teams[0].players[0].id", /lowercase letters, digits/, [["teams", 0, "players", 0, "id"], "Bad_Id"]],
  ["id start", "teams[0].orgId", /lowercase letters, digits/, [["teams", 0, "orgId"], "-org"]],
  ["id length", "teams[0].orgId", /at most 40/, [["teams", 0, "orgId"], "a".repeat(41)]],
  ["reserved id", "teams[0].orgId", /reserved/, [["teams", 0, "orgId"], "me"]],
  ["unique league ids", "leagues[1].id", /unique/, [["leagues"], [...sample.leagues, ...sample.leagues]]],
  ["unique season ids", "seasons[4].id", /unique/, [["seasons"], [...sample.seasons, season]]],
  [
    "unique team ids",
    `teams[${sample.teams.length}].id`,
    /unique/,
    [["teams"], [...sample.teams, spareTeam(season.id, team.id)]],
  ],
  ["unique player ids", "teams[1].players[0].id", /unique/, [["teams", 1, "players", 0, "id"], player.id]],
  ["unique coach ids", "teams[1].coach.id", /unique/, [["teams", 1, "coach", "id"], team.coach.id]],
  ["league exists", "seasons[0].leagueId", /does not exist/, [["seasons", 0, "leagueId"], "nowhere"]],
  [
    "season exists",
    `teams[${sample.teams.length}].seasonId`,
    /does not exist/,
    [["teams"], [...sample.teams, spareTeam("nowhere", "spare")]],
  ],
  ["league team exists", "seasons[0].teamIds[2]", /does not exist/, [["seasons", 0, "teamIds", 2], "nowhere"]],
  [
    "invitee exists",
    "seasons[0].event.inviteeIds[2]",
    /does not exist/,
    [["seasons", 0, "event", "inviteeIds", 2], "nowhere"],
  ],
  [
    "listed team is of this season",
    "seasons[0].teamIds[2]",
    /belongs to season/,
    [["seasons", 0, "teamIds", 2], sample.seasons[1]?.teamIds[0]],
  ],
  [
    "player names its team",
    "teams[0].players[0].teamId",
    /team that contains it/,
    [["teams", 0, "players", 0, "teamId"], "nowhere"],
  ],
  [
    "coach names its team",
    "teams[0].coach.teamId",
    /team that contains it/,
    [["teams", 0, "coach", "teamId"], "nowhere"],
  ],
  ["short too short", "teams[0].short", /2 to 4 capital letters/, [["teams", 0, "short"], "A"]],
  ["short too long", "teams[0].short", /2 to 4 capital letters/, [["teams", 0, "short"], "ABCDE"]],
  ["short in lower case", "teams[0].short", /2 to 4 capital letters/, [["teams", 0, "short"], "Abc"]],
  ["7 league teams", "seasons[0].teamIds", /8 or 9/, [["seasons", 0, "teamIds"], season.teamIds.slice(1)]],
  [
    "10 league teams",
    "seasons[0].teamIds",
    /8 or 9/,
    [["teams"], [...sample.teams, spareTeam(season.id, "spare-1"), spareTeam(season.id, "spare-2")]],
    [
      ["seasons", 0, "teamIds"],
      [...season.teamIds, "spare-1", "spare-2"],
    ],
  ],
  ["repeated league team", "seasons[0].teamIds[1]", /only once/, [["seasons", 0, "teamIds", 1], season.teamIds[0]]],
  [
    "5 invitees",
    "seasons[0].event.inviteeIds",
    /exactly 6/,
    [["seasons", 0, "event", "inviteeIds"], season.event.inviteeIds.slice(1)],
  ],
  [
    "repeated invitee",
    "seasons[0].event.inviteeIds[1]",
    /only once/,
    [["seasons", 0, "event", "inviteeIds", 1], season.event.inviteeIds[0]],
  ],
  [
    "invitee from the league",
    "seasons[0].event.inviteeIds[1]",
    /league team of this season/,
    [["seasons", 0, "event", "inviteeIds", 1], season.teamIds[0]],
  ],
  ["5 people rated 78 or lower", "teams", /at least 6 different people/, [["teams"], teamsWithCheapPeople(5)]],
  ["4 starters", "teams[0].players", /exactly 5 starters/, [["teams", 0, "players", 0, "starter"], false]],
  [
    "a role without starter",
    "teams[0].players",
    /exactly 5 starters/,
    [["teams", 0, "players", 0, "role"], "MID"],
    [["teams", 0, "players", 0, "alt"], []],
  ],
  ["no reserve", "teams[0].players", /1 to 5 reserves/, [["teams", 0, "players"], starters]],
  ["6 reserves", "teams[0].players", /1 to 5 reserves/, [["teams", 0, "players"], withReserves(6)]],
  ...[59, 96, 80.5, "80"].map(
    (rating): Case => [
      `rating ${JSON.stringify(rating)}`,
      "teams[0].players[0].rating",
      /integer from 60 to 95/,
      [["teams", 0, "players", 0, "rating"], rating],
    ],
  ),
  ["season number", "seasons[0].number", /integer/, [["seasons", 0, "number"], 1.5]],
  ["season year", "seasons[0].year", /integer/, [["seasons", 0, "year"], 2025.5]],
  ["wins", "teams[0].record.w", /integer/, [["teams", 0, "record", "w"], 1.5]],
  ["losses", "teams[0].record.l", /integer/, [["teams", 0, "record", "l"], 1.5]],
  ["alt with own role", "teams[0].players[0].alt[0]", /own role/, [["teams", 0, "players", 0, "alt"], [player.role]]],
  [
    "a person twice",
    "teams[0].players[1].personId",
    /only once per team/,
    [["teams", 0, "players", 1, "personId"], player.personId],
  ],
  [
    "a coach who also plays",
    "teams[0].coach.personId",
    /only once per team/,
    [["teams", 0, "coach", "personId"], player.personId],
  ],
  [
    "long player name",
    "teams[0].players[0].name",
    /1 to 16 characters/,
    [["teams", 0, "players", 0, "name"], "x".repeat(17)],
  ],
  ["long coach name", "teams[0].coach.name", /1 to 16 characters/, [["teams", 0, "coach", "name"], "x".repeat(17)]],
  ["long team name", "teams[0].name", /1 to 22 characters/, [["teams", 0, "name"], "x".repeat(23)]],
  ["unknown skill", "teams[0].coach.skill", /fast_start/, [["teams", 0, "coach", "skill"], "lucky"]],
]

describe("a broken copy is rejected with one problem at the right path", () => {
  test.each(cases.map(([rule, path, says, ...edits]) => ({ rule, path, says, edits })))("$rule", (row) => {
    expect(problemsOf(broken(row.edits))).toEqual([{ path: row.path, message: expect.stringMatching(row.says) }])
  })
})

describe("the limits themselves are allowed", () => {
  test.each<{ limit: string; edit: Edit }>([
    { limit: "6 people rated 78 or lower", edit: [["teams"], teamsWithCheapPeople(6)] },
    { limit: "5 reserves", edit: [["teams", 0, "players"], withReserves(5)] },
    { limit: "names of 16 characters", edit: [["teams", 0, "players", 0, "name"], "x".repeat(16)] },
    { limit: "names of 22 characters", edit: [["teams", 0, "name"], "x".repeat(22)] },
    { limit: "no record", edit: [["teams", 0, "record"], null] },
    { limit: "rating 60", edit: [["teams", 0, "players", 0, "rating"], 60] },
    { limit: "rating 95", edit: [["teams", 0, "players", 0, "rating"], 95] },
  ])("$limit", ({ edit }) => {
    expect(problemsOf(broken([edit]))).toEqual([])
  })
})

describe("a real catalog", () => {
  test("is accepted with license, attribution and one source per team", () => {
    expect(problemsOf(broken([], real))).toEqual([])
  })

  test.each<{ path: string; edit: Edit }>([
    { path: "license", edit: [["license"], undefined] },
    { path: "license", edit: [["license"], "AGPL-3.0-or-later"] },
    { path: "attribution", edit: [["attribution"], undefined] },
    { path: "teams[3].sourceUrl", edit: [["teams", 3, "sourceUrl"], undefined] },
    { path: "teams[3].sourceUrl", edit: [["teams", 3, "sourceUrl"], "javascript:alert(1)"] },
  ])("needs a proper $path (instead of $edit.1)", ({ path, edit }) => {
    const [field = ""] = path.split(".").slice(-1)
    expect(problemsOf(broken([edit], real))).toEqual([{ path, message: expect.stringContaining(field) }])
  })
})

test("a problem carries the line of the broken value, or of its parent when the value is missing", () => {
  const lineAt = (edit: Edit) => {
    const text = broken([edit])
    const result = validateCatalog(text)
    if (result.ok) throw new Error("expected a rejected catalog")
    return text.split("\n")[(result.problems[0]?.line ?? 0) - 1]?.trim()
  }
  expect(lineAt([["teams", 5, "players", 2, "rating"], 12])).toBe('"rating": 12,')
  expect(lineAt([["teams", 5, "coach", "name"], undefined])).toBe('"coach": {')
  expect(lineAt([["teams", 5, "name"], 'a brace }, a quote " and more'])).toMatch(/^"name": "a brace/)
})

test("text that is not JSON is reported instead of thrown", () => {
  const result = validateCatalog('{\n  "schema": 1,\n}')
  expect(result).toMatchObject({ ok: false, problems: [{ path: "", message: expect.stringMatching(/line 3/) }] })
})
