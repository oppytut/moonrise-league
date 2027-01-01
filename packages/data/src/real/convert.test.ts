import { describe, expect, test } from "vitest"
import { validateCatalog } from "../index.ts"
import {
  buildRealCatalog,
  CatalogBuildError,
  DEFAULT_REAL_ATTRIBUTION,
  defaultRating,
  type RealSeasonSource,
  roleOfLane,
  type SourceMember,
  type SourceTeam,
} from "./convert.ts"

const STARTER_LANES = ["exp laner", "jungler", "Mid", "gold lane", "roamer"] as const
const LEAGUE_NAMES = ["Alfa", "Bravo", "Cakra", "Delta", "Echo", "Foxtrot", "Golf", "Hotel"] as const
const INVITEE_NAMES = ["India", "Juliet", "Kilo", "Lima", "Mike", "Nov"] as const

const teamOf = (name: string): SourceTeam => ({ template: name, name, region: "Indonesia" })

function rosterOf(name: string): SourceMember[] {
  const code = name.slice(0, 3).toUpperCase()
  const starters: SourceMember[] = STARTER_LANES.map((lane, i) => ({
    team: name,
    name: `${code}${i + 1}`,
    page: `Pemain_${code}${i + 1}`,
    kind: "player",
    lane,
  }))
  const reserve: SourceMember = {
    team: name,
    name: `${code}6`,
    page: name === "Bravo" ? "Pemain_ALF6" : `Pemain_${code}6`,
    kind: "player",
    lane: "mid laner",
  }
  const coach: SourceMember = {
    team: name,
    name: `${code}C`,
    page: `Pelatih_${code}`,
    kind: "coach",
  }
  return [...starters, reserve, coach]
}

function source(overrides: Partial<RealSeasonSource> = {}): RealSeasonSource {
  const allNames = [...LEAGUE_NAMES, ...INVITEE_NAMES]
  const roster = allNames.flatMap(rosterOf)
  const starters = Object.fromEntries(
    LEAGUE_NAMES.map((name) => {
      const code = name.slice(0, 3).toUpperCase()
      return [name, STARTER_LANES.map((_, i) => `${code}${i + 1}`)]
    }),
  )
  for (const name of INVITEE_NAMES) {
    const code = name.slice(0, 3).toUpperCase()
    starters[name] = STARTER_LANES.map((_, i) => `${code}${i + 1}`)
  }
  return {
    league: "Liga Uji",
    season: { number: 1, year: 2027, teamTemplates: LEAGUE_NAMES },
    event: { name: "Kejuaraan Uji", inviteeTemplates: INVITEE_NAMES },
    teams: allNames.map(teamOf),
    roster,
    starters,
    records: { Alfa: { w: 12, l: 2 } },
    ratings: { Pemain_ALF1: 91 },
    sourceBaseUrl: "https://example.org/wiki",
    ...overrides,
  }
}

const problemsOf = (input: RealSeasonSource): readonly string[] => {
  try {
    buildRealCatalog(input)
    return []
  } catch (error) {
    if (error instanceof CatalogBuildError) return error.problems.map(({ message }) => message)
    throw error
  }
}

describe("buildRealCatalog", () => {
  test("builds a real catalog that passes the full validator", () => {
    const catalog = buildRealCatalog(source())
    expect(validateCatalog(JSON.stringify(catalog)).ok).toBe(true)
    expect(catalog.kind).toBe("real")
    expect(catalog.license).toBe("CC-BY-SA-3.0")
    expect(catalog.attribution).toBe(DEFAULT_REAL_ATTRIBUTION)
    expect(catalog.attribution).toContain("Liquipedia")
    expect(catalog.attribution).toContain("https://creativecommons.org/licenses/by-sa/3.0/")
    expect(catalog.version).toBe("real-s1")
    expect(catalog.leagues).toEqual([{ id: "liga-uji", name: "Liga Uji" }])
    expect(catalog.seasons[0]?.teamIds).toHaveLength(8)
    expect(catalog.seasons[0]?.event.inviteeIds).toHaveLength(6)
    expect(catalog.teams).toHaveLength(14)
    for (const team of catalog.teams)
      expect(team.sourceUrl).toEqual(expect.stringMatching(/^https:\/\/example\.org\/wiki\//))
  })

  test("maps every lane alias to its role and keeps secondary lanes as alt", () => {
    expect(roleOfLane("Exp_Laner")).toBe("EXP")
    expect(roleOfLane("JUNGLE")).toBe("JGL")
    expect(roleOfLane("mid")).toBe("MID")
    expect(roleOfLane("gold-laner")).toBe("GOLD")
    expect(roleOfLane("support")).toBe("ROAM")
    expect(roleOfLane("carry")).toBeNull()

    const base = source()
    const roster = base.roster.map((member) =>
      member.page === "Pemain_ALF1"
        ? { ...member, lane2: "mid laner" }
        : member.page === "Pemain_ALF2"
          ? { ...member, lane2: "jungle" }
          : member,
    )
    const catalog = buildRealCatalog({ ...base, roster })
    const alfa = catalog.teams.find((team) => team.name === "Alfa")
    expect(alfa?.players.find(({ name }) => name === "ALF1")).toMatchObject({ role: "EXP", alt: ["MID"] })
    expect(alfa?.players.find(({ name }) => name === "ALF2")?.alt).toEqual([])
    expect(alfa?.players.filter(({ starter }) => starter).map(({ role }) => role)).toEqual([
      "EXP",
      "JGL",
      "MID",
      "GOLD",
      "ROAM",
    ])
  })

  test("keeps one person id across teams and uses the given record and rating", () => {
    const catalog = buildRealCatalog(source())
    const alfa = catalog.teams.find((team) => team.name === "Alfa")
    const bravo = catalog.teams.find((team) => team.name === "Bravo")
    const inAlfa = alfa?.players.find(({ name }) => name === "ALF6")
    const inBravo = bravo?.players.find(({ name }) => name === "BRA6")
    expect(inAlfa?.personId).toBe("pemain-alf6")
    expect(inBravo?.personId).toBe("pemain-alf6")
    expect(inAlfa?.starter).toBe(false)
    expect(alfa?.record).toEqual({ w: 12, l: 2 })
    expect(bravo?.record).toBeNull()
    expect(alfa?.players.find(({ name }) => name === "ALF1")?.rating).toBe(91)
    expect(alfa?.short).toBe("ALF")
    expect(alfa?.sourceUrl).toBe("https://example.org/wiki/Alfa")
    expect(alfa?.coach).toMatchObject({ name: "ALFC", skill: null, personId: "pelatih-alf" })
  })

  test("gives a stable default rating inside the allowed range", () => {
    const rating = defaultRating("Pemain_XYZ1")
    expect(rating).toBe(defaultRating("Pemain_XYZ1"))
    expect(Number.isInteger(rating)).toBe(true)
    expect(rating).toBeGreaterThanOrEqual(60)
    expect(rating).toBeLessThanOrEqual(95)
  })

  test("uses an explicit short and page when given, and accepts a custom attribution", () => {
    const base = source({
      teams: source().teams.map((team) =>
        team.template === "Alfa" ? { ...team, short: "ALX", page: "Alfa_Esports" } : team,
      ),
      attribution: "Data uji rekaan.",
    })
    const alfa = buildRealCatalog(base).teams.find((team) => team.name === "Alfa")
    expect(alfa?.short).toBe("ALX")
    expect(alfa?.sourceUrl).toBe("https://example.org/wiki/Alfa_Esports")
    expect(buildRealCatalog(base).attribution).toBe("Data uji rekaan.")
  })

  test("trims the base address and encodes pages with spaces", () => {
    const base = source({
      sourceBaseUrl: "https://example.org/wiki/",
      teams: source().teams.map((team) => (team.template === "Alfa" ? { ...team, page: "Alfa Tim" } : team)),
    })
    const alfa = buildRealCatalog(base).teams.find((team) => team.name === "Alfa")
    expect(alfa?.sourceUrl).toBe("https://example.org/wiki/Alfa%20Tim")
  })
})

describe("buildRealCatalog refuses bad source rows", () => {
  test("an unknown lane names the player and the lane", () => {
    const base = source()
    const roster = base.roster.map((member) => (member.page === "Pemain_ALF3" ? { ...member, lane: "carry" } : member))
    expect(problemsOf({ ...base, roster })).toContain('unknown lane "carry" for player "ALF3" of team "Alfa"')
  })

  test("a player without a lane is refused", () => {
    const base = source()
    const roster = base.roster.map((member) => (member.page === "Pemain_ALF3" ? { ...member, lane: null } : member))
    expect(problemsOf({ ...base, roster })).toContain('player "ALF3" of team "Alfa" has no lane')
  })

  test("starters must cover each role once and exist in the squad", () => {
    const base = source()
    const swapped = { ...base.starters, Alfa: ["ALF1", "ALF2", "ALF3", "ALF4", "ALF6"] }
    const problems = problemsOf({ ...base, starters: swapped })
    expect(problems).toContain('team "Alfa" has two starters for MID')
    expect(problems).toContain('team "Alfa" has no starter for ROAM')

    const unknown = problemsOf({
      ...base,
      starters: { ...base.starters, Alfa: ["ALF1", "ALF2", "ALF3", "ALF4", "ZZZ"] },
    })
    expect(unknown).toContain('starter "ZZZ" of team "Alfa" is not a player of that team')

    const withoutAlfa = Object.fromEntries(Object.entries(base.starters).filter(([name]) => name !== "Alfa"))
    expect(problemsOf({ ...base, starters: withoutAlfa })).toContain('team "Alfa" has no starters list')
  })

  test("a team needs exactly one coach", () => {
    const base = source()
    const none = base.roster.filter((member) => member.page !== "Pelatih_ALF")
    expect(problemsOf({ ...base, roster: none })).toContain('team "Alfa" needs exactly one coach, found 0')

    const extra: SourceMember = { team: "Alfa", name: "ALFD", page: "Pelatih_ALFD", kind: "coach" }
    expect(problemsOf({ ...base, roster: [...base.roster, extra] })).toContain(
      'team "Alfa" needs exactly one coach, found 2',
    )
  })

  test("league and invitee lists are checked", () => {
    const base = source()
    const overlap = { ...base.event, inviteeTemplates: ["Alfa", ...INVITEE_NAMES.slice(1)] }
    expect(problemsOf({ ...base, event: overlap })).toContain('invitee "Alfa" is also a league team')

    const seven = { ...base.season, teamTemplates: LEAGUE_NAMES.slice(0, 7) }
    expect(problemsOf({ ...base, season: seven })).toContain("a season needs 8 or 9 teams")

    const missing = { ...base.event, inviteeTemplates: [...INVITEE_NAMES.slice(0, 5), "Tidak Ada"] }
    expect(problemsOf({ ...base, event: missing })).toContain('unknown team template "Tidak Ada"')
  })

  test("validator rules still apply to the result", () => {
    const base = source()
    const noReserve = base.roster.filter((member) => member.name !== "ALF6")
    expect(problemsOf({ ...base, roster: noReserve }).join("\n")).toMatch(/1 to 5 reserves/)

    const longName = base.roster.map((member) =>
      member.page === "Pemain_ALF6" ? { ...member, name: "NamaPemainYangSangatPanjang" } : member,
    )
    expect(problemsOf({ ...base, roster: longName }).join("\n")).toMatch(/1 to 16 characters/)

    expect(problemsOf({ ...base, sourceBaseUrl: "bukan alamat" }).join("\n")).toMatch(/sourceUrl/)
  })

  test("pages that would share one person id are refused, and a name too short needs a short", () => {
    const base = source()
    const clash = base.roster.map((member) =>
      member.page === "Pemain_ALF2" ? { ...member, page: "Pemain-ALF1" } : member,
    )
    expect(problemsOf({ ...base, roster: clash }).join("\n")).toMatch(/share the id "pemain-alf1"/)

    const teams = base.teams.map((team) => (team.template === "Alfa" ? { ...team, name: "A" } : team))
    expect(() => buildRealCatalog({ ...base, teams })).toThrow(/needs an explicit short/)
  })
})
