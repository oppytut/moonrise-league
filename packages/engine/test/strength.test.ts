import * as fc from "fast-check"
import { describe, expect, expectTypeOf, test } from "vitest"
import type * as strength from "../src/strength.ts"
import {
  chemistry,
  closerBonuses10,
  effectiveRatings,
  entryTeam,
  formPath,
  lostPrevious,
  ME,
  myTeam,
  type Occasion,
  ovrParts,
  penalty,
  predictTable,
  price,
  ratingsVisible,
  stageIds,
  type Team,
  teamOvr10,
  teamParts,
} from "../src/strength.ts"
import {
  type Catalog,
  type OvrPart,
  type Phase,
  type PlayerEntry,
  ROLES,
  type RunState,
  type SeriesResult,
  type SkillId,
  type TeamSeason,
} from "../src/types.ts"

const RUNS = { seed: 20261229, numRuns: 300 }

interface Tweaks {
  readonly ratings?: Readonly<Record<string, number>>
  readonly persons?: Readonly<Record<string, string>>
  readonly coaches?: Readonly<Record<string, string>>
  readonly skill?: SkillId | null
}

function makeTeam(id: string, orgId: string, seasonId: string, tweaks: Tweaks): TeamSeason {
  const player = (key: string, entry: Pick<PlayerEntry, "role" | "alt" | "starter">): PlayerEntry => {
    const playerId = `${id}-${key}`
    const personId = tweaks.persons?.[playerId] ?? `p-${playerId}`
    return { id: playerId, personId, name: playerId, teamId: id, rating: tweaks.ratings?.[playerId] ?? 80, ...entry }
  }
  const starters = ROLES.map((role) => player(role.toLowerCase(), { role, alt: [], starter: true }))
  const reserve = player("sub", { role: "MID", alt: ["EXP"], starter: false })
  const personId = tweaks.coaches?.[id] ?? `pc-${id}`
  const coach = { id: `c-${id}`, personId, name: `c-${id}`, teamId: id, skill: tweaks.skill ?? null }
  return {
    id,
    orgId,
    seasonId,
    name: id,
    short: "TST",
    region: "ID",
    record: null,
    players: [reserve, ...starters],
    coach,
  }
}

function makeCatalog(tweaks: Tweaks = {}): Catalog {
  const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${count - i}`)
  const season = (id: string, number: number, teamIds: readonly string[]) => ({
    id,
    leagueId: "l",
    number,
    year: 2020 + number,
    teamIds,
    event: { name: "e", format: "de8" as const, inviteeIds: ids("i", 6) },
  })
  return {
    schema: 1,
    version: "test",
    kind: "sample",
    leagues: [{ id: "l", name: "l" }],
    seasons: [season("s8", 1, ids("a", 8)), season("s9", 2, ids("b", 9))],
    teams: [
      ...ids("a", 8).map((id) => makeTeam(id, `o${id.slice(1)}`, "s8", tweaks)),
      ...ids("b", 9).map((id) => makeTeam(id, `o${id.slice(1)}`, "s9", tweaks)),
      ...ids("i", 6).map((id) => makeTeam(id, `x${id.slice(1)}`, "s9", tweaks)),
    ],
  }
}

const SLOTS = { EXP: "b1-exp", JGL: "b2-jgl", MID: "b3-mid", GOLD: "b4-gold", ROAM: "b5-roam", SUB: "a6-sub" }
const MINE: Team = { teamId: ME, starters: SLOTS, coachId: "c-i1" }
const PLAIN = { "b1-exp": 80, "b2-jgl": 80, "b3-mid": 84, "b4-gold": 82, "b5-roam": 95 }
const WEEK_5: Occasion = {
  seasonSeed: "moonrise",
  seasonId: "s9",
  stageId: "w5",
  opponentOvr10: null,
  lostPrevious: false,
}

function seedWhere(playerId: string, stageIndex: number, form: number): string {
  for (let i = 0; i < 20000; i++) if (formPath(`s${i}`, playerId, stageIndex + 1)[stageIndex] === form) return `s${i}`
  throw new Error(`no seed gives form ${form}`)
}

function gain10(skill: SkillId, occasion: Partial<Occasion>, tweaks: Tweaks = {}): number {
  const when = { ...WEEK_5, ...occasion }
  return teamOvr10(MINE, when, makeCatalog({ ...tweaks, skill })) - teamOvr10(MINE, when, makeCatalog(tweaks))
}

function total(parts: readonly OvrPart[]): number {
  return parts.reduce((sum, part) => sum + part.value10, 0)
}

function makeState(changes: Partial<RunState> = {}): RunState {
  return {
    config: { mode: "hard", draftSeed: "d", seasonSeed: "moonrise", engineVersion: "1", catalogVersion: "1" },
    phase: "between",
    seasonId: "s9",
    replacedTeamId: "b9",
    counters: { wheel: 0, coach: 0, mid: 0 },
    rerolls: 2,
    offer: null,
    slots: SLOTS,
    coachId: "c-i1",
    undo: null,
    stage: "w2",
    series: [],
    table: [],
    league: {},
    event: {},
    ...changes,
  }
}

function played(id: string, foe: string, result: Pick<SeriesResult, "ovr10" | "winner">): SeriesResult {
  const { SUB: _, ...mine } = SLOTS
  const theirs = {
    EXP: `${foe}-exp`,
    JGL: `${foe}-jgl`,
    MID: `${foe}-mid`,
    GOLD: `${foe}-gold`,
    ROAM: `${foe}-roam`,
  }
  const stageId = id.split("-")[0] ?? ""
  return { id, stageId, teamIds: [foe, ME], lineups: [theirs, mine], bestOf: 3, games: [], ...result }
}

test("the plan functions keep their contract signatures", () => {
  expectTypeOf<typeof strength.ratingsVisible>().toEqualTypeOf<(state: RunState) => boolean>()
  expectTypeOf<typeof strength.ovrParts>().toEqualTypeOf<
    (state: RunState, catalog: Catalog, teamId: string, seriesId: string | null) => readonly OvrPart[]
  >()
  expectTypeOf<typeof strength.predictTable>().toEqualTypeOf<
    (state: RunState, catalog: Catalog) => readonly { teamId: string; ovr10: number }[]
  >()
})

describe("player rules", () => {
  test("price follows the budget table", () => {
    const table = [60, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 95].map((rating) => price(rating))
    expect(table).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 9, 11, 23])
  })

  test("penalty is 0 for the own role and the reserve, -1 for a second role, -10 otherwise", () => {
    const player = { role: "MID", alt: ["EXP", "ROAM"] } as const
    const penalties = [...ROLES, "SUB" as const].map((slot) => penalty(player, slot))
    expect(penalties).toEqual([-1, -10, 0, -10, -1, 0])
  })

  test.each([
    { teams: ["o1/a", "o1/a", "o1/a", "o1/a", "o1/a"], expected: 6 },
    { teams: ["o1/a", "o1/a", "o2/b", "o3/c", "o4/d"], expected: 2 },
    { teams: ["o1/a", "o1/b", "o2/c", "o3/d", "o4/e"], expected: 1 },
    { teams: ["o1/a", "o1/a", "o1/b", "o2/c", "o3/d"], expected: 4 },
    { teams: ["o1/a", "o1/a", "o2/b", "o2/c", "o3/d"], expected: 3 },
    { teams: ["o1/a", "o2/b", "o3/c", "o4/d", "o5/e"], expected: 0 },
    { teams: [], expected: 0 },
  ])("chemistry of $teams is $expected", ({ teams, expected }) => {
    const starters = teams.map((text) => ({ orgId: text.slice(0, 2), teamId: text }))
    expect(chemistry(starters)).toBe(expected)
  })

  test("formPath reproduces the reference prototype", () => {
    expect(formPath("moonrise", "p-1", 20)).toEqual([1, -2, 0, 0, 0, -3, -1, 3, 2, 3, 2, 1, -3, 0, -2, 0, -2, 1, 3, -1])
    expect(formPath("moonrise", "p-1", 3)).toEqual([1, -2, 0])
  })

  test("a season has 7 or 9 weeks, then 5 playoff and 6 event stages", () => {
    const playoffs = ["p1", "p2", "p3", "p4", "p5", "e1", "e2", "e3", "e4", "e5", "e6"]
    const [eight, nine] = makeCatalog().seasons.map(stageIds)
    expect(eight).toEqual(["w1", "w2", "w3", "w4", "w5", "w6", "w7", ...playoffs])
    expect(nine).toEqual(["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8", "w9", ...playoffs])
  })
})

describe("team strength", () => {
  test("base OVR of 80, 80, 84, 82, 95 without chemistry is 842", () => {
    expect(teamOvr10(MINE, null, makeCatalog({ ratings: PLAIN, skill: "world_stage" }))).toBe(842)
  })

  test("five teammates add 6 chemistry for me and the flat cohesion for a league team", () => {
    const catalog = makeCatalog()
    const team = catalog.teams.find((entry) => entry.id === "b2")
    if (team === undefined) throw new Error("fixture team is missing")
    const league = entryTeam(team)
    expect(league.starters).toEqual({ EXP: "b2-exp", JGL: "b2-jgl", MID: "b2-mid", GOLD: "b2-gold", ROAM: "b2-roam" })
    expect(teamOvr10({ ...league, teamId: ME }, null, catalog)).toBe(830)
    expect(teamOvr10(league, null, catalog)).toBe(810)
    expect(teamParts(league, null, catalog).at(-1)).toEqual({ kind: "cohesion", playerId: null, value10: 10 })
  })

  test("the reserve changes neither chemistry nor strength", () => {
    const team = myTeam({ slots: { ...SLOTS, SUB: "b1-sub" }, coachId: null })
    expect(teamOvr10(team, null, makeCatalog({ ratings: PLAIN }))).toBe(842)
  })

  test("an unfinished team counts the slots that are filled", () => {
    const team = myTeam({ slots: { ...SLOTS, MID: null, ROAM: null }, coachId: null })
    expect(teamOvr10(team, null, makeCatalog({ ratings: PLAIN }))).toBe(484)
    expect(() => effectiveRatings(team, null, makeCatalog())).toThrow(RangeError)
  })

  test("form is read at the index of the stage in its own season", () => {
    const forms = Object.values(SLOTS)
      .slice(0, 5)
      .map((id) => formPath("moonrise", id, 20))
    const at = (index: number) => 800 + 2 * forms.reduce((sum, path) => sum + (path[index] ?? 0), 0)
    const catalog = makeCatalog()
    expect(teamOvr10(MINE, { ...WEEK_5, stageId: "p1" }, catalog)).toBe(at(9))
    expect(teamOvr10(MINE, { ...WEEK_5, stageId: "p1", seasonId: "s8" }, catalog)).toBe(at(7))
    expect(teamOvr10(MINE, { ...WEEK_5, stageId: "e6" }, catalog)).toBe(at(19))
  })

  test("a rating limit shows up as a cap part", () => {
    const seasonSeed = seedWhere("b5-roam", 4, 4)
    const catalog = makeCatalog({ ratings: { "b5-roam": 97, "a1-sub": 45 } })
    const team: Team = { ...MINE, starters: { ...SLOTS, GOLD: "a1-sub" } }
    const parts = teamParts(team, { ...WEEK_5, seasonSeed }, catalog)
    expect(parts.filter((part) => part.playerId === "b5-roam")).toEqual([
      { kind: "player", playerId: "b5-roam", value10: 194 },
      { kind: "form", playerId: "b5-roam", value10: 8 },
      { kind: "cap", playerId: "b5-roam", value10: -4 },
    ])
    expect(teamParts(team, null, catalog).filter((part) => part.playerId === "a1-sub")).toEqual([
      { kind: "player", playerId: "a1-sub", value10: 90 },
      { kind: "penalty", playerId: "a1-sub", value10: -20 },
      { kind: "cap", playerId: "a1-sub", value10: 10 },
    ])
  })

  test("an unknown player, coach or stage is an error", () => {
    const catalog = makeCatalog()
    expect(() => teamOvr10({ ...MINE, starters: { ...SLOTS, MID: "nobody" } }, null, catalog)).toThrow(RangeError)
    expect(() => teamOvr10({ ...MINE, coachId: "nobody" }, WEEK_5, catalog)).toThrow(RangeError)
    expect(() => teamOvr10(MINE, { ...WEEK_5, stageId: "w8", seasonId: "s8" }, catalog)).toThrow(RangeError)
  })
})

describe("coach", () => {
  test("fast_start gives 10 in weeks 1 to 3", () => {
    expect(["w1", "w3", "w4", "p1", "e1"].map((stageId) => gain10("fast_start", { stageId }))).toEqual([
      10, 10, 0, 0, 0,
    ])
  })

  test("closer is a bonus of the last possible game only", () => {
    const catalog = makeCatalog({ skill: "closer" })
    expect(gain10("closer", {})).toBe(0)
    expect(closerBonuses10("c-i1", 3, catalog)).toEqual([0, 0, 20])
    expect(closerBonuses10("c-i1", 5, catalog)).toEqual([0, 0, 0, 0, 20])
    expect(closerBonuses10("c-i1", 3, makeCatalog())).toEqual([0, 0, 0])
    expect(closerBonuses10(null, 3, catalog)).toEqual([0, 0, 0])
  })

  test("giant_slayer gives 15 when the opponent is at least 30 higher before the bonus", () => {
    const own = teamOvr10(MINE, WEEK_5, makeCatalog())
    const gains = [own + 29, own + 30, own - 30, null].map((opponentOvr10) => gain10("giant_slayer", { opponentOvr10 }))
    expect(gains).toEqual([0, 15, 0, 0])
  })

  test("playoff_mode gives 10 in league playoffs", () => {
    expect(["w9", "p1", "p5", "e1"].map((stageId) => gain10("playoff_mode", { stageId }))).toEqual([0, 10, 10, 0])
  })

  test("bounce_back gives 15 after a lost series", () => {
    expect([false, true].map((lostPrevious) => gain10("bounce_back", { lostPrevious }))).toEqual([0, 15])
  })

  test.each([
    { form: -3, value10: 4 },
    { form: -1, value10: 2 },
    { form: 2, value10: 0 },
  ])("steady_hand halves a negative form of $form towards zero", ({ form, value10 }) => {
    const seasonSeed = seedWhere("b1-exp", 4, form)
    const parts = teamParts(MINE, { ...WEEK_5, seasonSeed }, makeCatalog({ skill: "steady_hand" }))
    const coach = parts.filter((part) => part.kind === "coach" && part.playerId === "b1-exp")
    expect(total(coach)).toBe(value10)
  })

  test("talent_scout gives 2 rating to starters with a base rating of 78 or lower", () => {
    const ratings = { "b1-exp": 78, "b2-jgl": 79, "b3-mid": 70, "a6-sub": 60 }
    expect(gain10("talent_scout", {}, { ratings })).toBe(8)
  })

  test("world_stage gives 15 in the international event", () => {
    expect(["w1", "p5", "e1", "e6"].map((stageId) => gain10("world_stage", { stageId }))).toEqual([0, 0, 15, 15])
  })

  test.each([
    { form: 0, skill: null, value10: 2 },
    { form: 4, skill: null, value10: 0 },
    { form: -3, skill: "steady_hand", value10: 6 },
  ] as const)("a pupil with form $form and skill $skill gets $value10 from the coach", ({ form, skill, value10 }) => {
    const seasonSeed = seedWhere("b1-exp", 4, form)
    const pupil = { persons: { "a3-sub": "p-b1-exp" }, coaches: { a3: "pc-i1" } }
    const parts = teamParts(MINE, { ...WEEK_5, seasonSeed }, makeCatalog({ ...pupil, skill }))
    const coach = parts.filter((part) => part.kind === "coach" && part.playerId === "b1-exp")
    expect(total(coach)).toBe(value10)
  })

  test("base OVR and other teams have no coach effect", () => {
    const team: Team = { ...MINE, teamId: "b9" }
    const occasion = { ...WEEK_5, stageId: "e1" }
    const skilled = makeCatalog({ skill: "world_stage", coaches: { b1: "pc-i1" } })
    expect(teamOvr10(team, occasion, skilled)).toBe(teamOvr10(team, occasion, makeCatalog()))
    expect(teamOvr10(MINE, null, skilled)).toBe(800)
  })

  test("only the latest series of me decides lostPrevious", () => {
    const lost = played("w1-0", "b2", { ovr10: [0, 0], winner: 0 })
    const won = played("w1-9", "b3", { ovr10: [0, 0], winner: 1 })
    const other: SeriesResult = { ...lost, teamIds: ["b4", "b5"] }
    expect([[], [lost], [lost, won], [won, lost], [lost, other]].map(lostPrevious)).toEqual([
      false,
      true,
      false,
      true,
      true,
    ])
  })
})

describe("run views", () => {
  const phases: readonly Phase[] = [
    ...(["spin", "pick", "coachSpin", "coachTake", "build"] as const),
    ...(["ready", "between", "midOffer", "midPick", "done"] as const),
  ]

  test.each([
    { mode: "hard", hidden: 0 },
    { mode: "normal", hidden: 5 },
    { mode: "practice", hidden: 5 },
  ] as const)("$mode hides ratings in the first $hidden phases", ({ mode, hidden }) => {
    const config = { ...makeState().config, mode }
    expect(phases.map((phase) => ratingsVisible(makeState({ config, phase })))).toEqual(
      phases.map((_, i) => i >= hidden),
    )
  })

  test("ovrParts explains the base OVR of the current team", () => {
    const catalog = makeCatalog({ ratings: PLAIN, skill: "world_stage" })
    const parts = ovrParts(makeState({ slots: { ...SLOTS, EXP: "b2-sub" } }), catalog, ME, null)
    expect(parts).toContainEqual({ kind: "penalty", playerId: "b2-sub", value10: -2 })
    expect(parts).toContainEqual({ kind: "chemistry", playerId: null, value10: 10 })
    expect(total(parts)).toBe(850)
    expect(total(ovrParts(makeState(), catalog, "b7", null))).toBe(810)
    expect(total(ovrParts(makeState(), catalog, "i4", null))).toBe(810)
  })

  test("while ratings are hidden only penalty and chemistry parts are returned", () => {
    const config = { ...makeState().config, mode: "normal" as const }
    const state = makeState({ config, phase: "pick", slots: { ...SLOTS, EXP: "b2-sub", GOLD: null } })
    const catalog = makeCatalog({ ratings: { "b2-sub": 99, "b5-roam": 30 } })
    expect(ovrParts(state, catalog, ME, null)).toEqual([
      { kind: "penalty", playerId: "b2-sub", value10: -2 },
      { kind: "chemistry", playerId: null, value10: 10 },
    ])
    expect(ovrParts(state, catalog, "b7", null)).toEqual([])
    expect(predictTable(state, catalog)).toEqual([])
  })

  test.each(["bounce_back", "giant_slayer", "fast_start", "steady_hand"] as const)(
    "ovrParts of played series add up to the stored ovr10 with %s",
    (skill) => {
      const catalog = makeCatalog({ skill, ratings: { "b2-exp": 95, "b2-mid": 95, "b2-gold": 95 } })
      const series: SeriesResult[] = []
      for (const [id, foe, winner] of [
        ["w1-0", "b2", 0],
        ["w1-5", "b3", 1],
        ["w2-1", "b2", 1],
      ] as const) {
        const entry = catalog.teams.find((team) => team.id === foe)
        if (entry === undefined) throw new Error("fixture team is missing")
        const when = { ...WEEK_5, stageId: id.slice(0, 2) }
        const opponentOvr10 = teamOvr10(entryTeam(entry), when, catalog)
        const own = teamOvr10(MINE, { ...when, opponentOvr10, lostPrevious: lostPrevious(series) }, catalog)
        series.push(played(id, foe, { ovr10: [opponentOvr10, own], winner }))
      }
      const state = makeState({ series, slots: { ...SLOTS, EXP: "a6-sub", SUB: "b1-exp" } })
      for (const { id, teamIds, ovr10 } of series)
        expect(teamIds.map((teamId) => total(ovrParts(state, catalog, teamId, id)))).toEqual(ovr10)
      const bonuses = series.map(({ id }) =>
        total(ovrParts(state, catalog, ME, id).filter((part) => part.kind === "coach" && part.playerId === null)),
      )
      const expected = {
        bounce_back: [0, 15, 0],
        giant_slayer: [15, 0, 15],
        fast_start: [10, 10, 10],
        steady_hand: [0, 0, 0],
      }
      expect(bonuses).toEqual(expected[skill])
    },
  )

  test("ovrParts rejects a series or team that does not exist", () => {
    const state = makeState({ series: [played("w1-0", "b2", { ovr10: [0, 0], winner: 0 })] })
    expect(() => ovrParts(state, makeCatalog(), ME, "w1-1")).toThrow(RangeError)
    expect(() => ovrParts(state, makeCatalog(), "b3", "w1-0")).toThrow(RangeError)
    expect(() => ovrParts(state, makeCatalog(), "nobody", null)).toThrow(RangeError)
  })

  test("predictTable orders by base OVR, then me, then the lower id", () => {
    const mine = Object.fromEntries(["b1-exp", "b2-jgl", "b3-mid", "b4-gold", "b5-roam"].map((id) => [id, 81]))
    const catalog = makeCatalog({ skill: "world_stage", ratings: { ...mine, "b6-exp": 84, "b7-exp": 70 } })
    const table = predictTable(makeState(), catalog)
    expect(table.map((row) => row.teamId)).toEqual(["b6", "b1", "b2", "b3", "b4", "b5", ME, "b8", "b7"])
    expect(table.map((row) => row.ovr10)).toEqual([818, 812, 812, 812, 812, 812, 810, 810, 790])
  })
})

describe("limits", () => {
  const seedArb = fc.stringMatching(/^[A-Za-z0-9_-]{1,16}$/)

  test("form never leaves -4..4", async () => {
    await fc.assert(
      fc.property(seedArb, seedArb, (seasonSeed, playerId) => {
        const path = formPath(seasonSeed, playerId, 20)
        expect(path).toHaveLength(20)
        for (const form of path) expect(Number.isInteger(form) && form >= -4 && form <= 4).toBe(true)
      }),
      RUNS,
    )
  })

  test("chemistry never exceeds 6", async () => {
    const starterArb = fc.integer({ min: 0, max: 5 }).map((n) => ({ orgId: `o${n % 3}`, teamId: `t${n}` }))
    await fc.assert(
      fc.property(fc.array(starterArb, { maxLength: 5 }), (starters) => {
        expect(chemistry(starters)).toBeGreaterThanOrEqual(0)
        expect(chemistry(starters)).toBeLessThanOrEqual(6)
      }),
      RUNS,
    )
  })

  test("effective ratings stay in 40..99 and give the same total as the formula", async () => {
    const teamArb = fc.record({
      ids: fc.shuffledSubarray(Object.values(SLOTS), { minLength: 5, maxLength: 5 }),
      ratings: fc.array(fc.integer({ min: 30, max: 110 }), { minLength: 6, maxLength: 6 }),
      stageIndex: fc.integer({ min: 0, max: 19 }),
    })
    await fc.assert(
      fc.property(seedArb, teamArb, (seasonSeed, { ids, ratings, stageIndex }) => {
        const byId = Object.fromEntries(Object.values(SLOTS).map((id, i) => [id, ratings[i] ?? 80]))
        const catalog = makeCatalog({ ratings: byId })
        const [EXP = "", JGL = "", MID = "", GOLD = "", ROAM = ""] = ids
        const starters = { EXP, JGL, MID, GOLD, ROAM }
        const stageId = catalog.seasons.map(stageIds)[1]?.[stageIndex] ?? ""
        const occasion = { ...WEEK_5, seasonSeed, stageId }
        const expected = ROLES.map((role) => {
          const id = starters[role]
          const natural = id === SLOTS[role] ? 0 : id === "a6-sub" && role === "EXP" ? -1 : -10
          const off = id === "a6-sub" && role === "MID" ? 0 : natural
          const form = formPath(seasonSeed, id, stageIndex + 1)[stageIndex] ?? 0
          return Math.min(99, Math.max(40, (byId[id] ?? 80) + off + form))
        })
        const team: Team = { teamId: ME, starters, coachId: null }
        const effective = effectiveRatings(team, occasion, catalog)
        expect(ROLES.map((role) => effective[role])).toEqual(expected)
        expect(teamOvr10(team, occasion, catalog)).toBe(2 * expected.reduce((sum, rating) => sum + rating, 0))
      }),
      RUNS,
    )
  })
})
