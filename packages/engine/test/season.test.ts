import { readFileSync } from "node:fs"
import * as fc from "fast-check"
import { describe, expect, test } from "vitest"
import { digest } from "../src/hash.ts"
import { stream } from "../src/random.ts"
import { budgetLeft, findPlayer, leagueTeams, turnWheel } from "../src/roster.ts"
import { legalSeason, reduceSeason } from "../src/season.ts"
import { playSeries } from "../src/series.ts"
import { seasonMvp, seasonStats } from "../src/stats.ts"
import { tellGame } from "../src/story.ts"
import { closerBonuses10, effectiveRatings, ME, ovrParts, penalty, price } from "../src/strength.ts"
import {
  type Action,
  type Catalog,
  type GameEvent,
  type GameResult,
  type Mode,
  ROLES,
  type Role,
  type RunState,
  type SeriesResult,
  type SkillId,
  type Slot,
} from "../src/types.ts"

const catalog: Catalog = JSON.parse(readFileSync(new URL("../../data/catalogs/sample.json", import.meta.url), "utf8"))
const SLOTS: readonly Slot[] = [...ROLES, "SUB"]

interface Setup {
  readonly seasonId?: string
  readonly mode?: Mode
  readonly skill?: SkillId
  readonly quality?: 1 | 0 | -1
}

function ready(seed: string, { seasonId = "s4", mode = "normal", skill, quality = 0 }: Setup = {}): RunState {
  const rng = stream(seed, "test")
  const season = catalog.seasons.find((entry) => entry.id === seasonId)
  const teams = leagueTeams(catalog)
  const coaches = teams.map((team) => team.coach).filter((coach) => skill === undefined || coach.skill === skill)
  const pool = rng
    .shuffle(teams.flatMap((team) => team.players))
    .filter((player) => mode !== "hard" || player.rating <= 84)
    .sort((a, b) => quality * (b.rating - a.rating))
  const persons = new Set<string>()
  const take = (slot: Slot): string => {
    const player = pool.find((entry) => !persons.has(entry.personId) && (slot === "SUB" || entry.role === slot))
    if (player === undefined) throw new Error(`nobody for ${slot}`)
    persons.add(player.personId)
    return player.id
  }
  return deepFreeze({
    config: { mode, draftSeed: `${seed}-draft`, seasonSeed: seed, engineVersion: "1", catalogVersion: "1" },
    phase: mode === "practice" ? "build" : "ready",
    seasonId,
    replacedTeamId: season?.teamIds[rng.int(season.teamIds.length)] ?? "",
    counters: { wheel: 6, coach: 1, mid: 0 },
    rerolls: 2,
    offer: null,
    slots: {
      EXP: take("EXP"),
      JGL: take("JGL"),
      MID: take("MID"),
      GOLD: take("GOLD"),
      ROAM: take("ROAM"),
      SUB: take("SUB"),
    },
    coachId: coaches[rng.int(coaches.length)]?.id ?? null,
    undo: null,
    stage: null,
    series: [],
    table: [],
    league: {},
    event: {},
  })
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value))
    for (const member of Object.values(Object.freeze(value))) deepFreeze(member)
  return value
}

const act = (state: RunState, action: Action): RunState => deepFreeze(reduceSeason(state, action, catalog))
const started = (seed: string, setup?: Setup): RunState => act(ready(seed, setup), { t: "start" })
const rankOf = (state: RunState): number => state.table.findIndex((row) => row.teamId === ME) + 1
const plays = (series: Pick<SeriesResult, "teamIds">): boolean => series.teamIds.includes(ME)

function playUntil(from: RunState, stop: (state: RunState) => boolean): RunState {
  let state = from
  while (state.phase !== "done" && !stop(state))
    state = act(state, { t: state.phase === "midOffer" ? "midSkip" : "play" })
  return state
}

function findRun(setup: Setup, stage: string, wanted: (state: RunState) => boolean): RunState {
  for (let i = 0; i < 100; i++) {
    const state = playUntil(started(`find-${i}`, setup), (now) => now.stage === stage)
    if (state.stage === stage && wanted(state)) return state
  }
  throw new Error("no such run in 100 seeds")
}

function expectIllegal(state: RunState, ...actions: readonly Action[]): void {
  for (const action of actions)
    expect(() => reduceSeason(state, action, catalog), action.t).toThrow(
      expect.objectContaining({ code: "ILLEGAL_ACTION" }),
    )
}

function randomAction(state: RunState, next: (n: number) => number): Action {
  const { actions, swaps, options } = legalSeason(state, catalog)
  const swap = swaps[next(3 * swaps.length + 1)]
  if (swap !== undefined) return { t: "swap", role: swap.role }
  if (state.phase === "midOffer") return { t: next(4) === 0 ? "midSkip" : "midSpin" }
  if (state.phase === "midPick" && next(4) > 0) {
    const open = options.filter((option) => option.slots.length > 0)
    const option = open[next(open.length)]
    const slot = option?.slots[next(option.slots.length)]?.slot
    if (option !== undefined && slot !== undefined) return { t: "midPick", playerId: option.playerId, slot }
  }
  expect(actions).toContain(state.phase === "midPick" ? "midSkip" : "play")
  return { t: state.phase === "midPick" ? "midSkip" : "play" }
}

describe.each([
  { seasonId: "s1", teams: 8, mid: "w5", series: 78 },
  { seasonId: "s2", teams: 8, mid: "w5", series: 78 },
  { seasonId: "s3", teams: 9, mid: "w6", series: 94 },
  { seasonId: "s4", teams: 9, mid: "w6", series: 94 },
])("300 random seasons of $seasonId", ({ seasonId, teams, mid, series }) => {
  test("finish in done with every place given and kills equal to deaths", { timeout: 120000 }, () => {
    const used = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const seed = `${seasonId}-${i}`
      const mode = (["normal", "hard", "practice"] as const)[i % 3] ?? "normal"
      const rng = stream(seed, "walk")
      let state = reduceSeason(ready(seed, { seasonId, mode }), { t: "start" }, catalog)
      while (state.phase !== "done") {
        const action = randomAction(state, rng.int)
        used.add(action.t)
        const after = reduceSeason(state, action, catalog)
        if (action.t === "play") {
          const offered = after.stage === mid && mode !== "practice" && rankOf(after) > 6
          expect(after.phase).toBe(offered ? "midOffer" : after.stage === null ? "done" : "between")
        }
        state = after
      }
      expect(state.stage).toBeNull()
      expect(state.series).toHaveLength(series)
      expect(new Set(state.series.map(({ id }) => id)).size).toBe(series)
      expect(Object.keys(state.league).sort()).toEqual(state.table.map((row) => row.teamId).sort())
      expect(Object.values(state.league).sort().join(" ")).toBe(
        ["1,1", "2,2", "3,3", "4,4", "5,6", "5,6", "7,7", "8,8", "9,9"].slice(0, teams).join(" "),
      )
      expect(Object.values(state.event).sort().join(" ")).toBe("1,1 2,2 3,3 4,4 5,6 5,6 7,8 7,8")
      const uneven = state.series.filter((played) => {
        const stats = seasonStats({ ...state, series: [played] })
        const sum = (side: 0 | 1, key: "kills" | "deaths") =>
          stats.reduce((total, row) => total + (row.teamId === played.teamIds[side] ? row[key] : 0), 0)
        return sum(0, "kills") !== sum(1, "deaths") || sum(1, "kills") !== sum(0, "deaths")
      })
      expect(uneven).toEqual([])
      if (mode === "hard") expect(budgetLeft(state.slots, catalog)).toBeGreaterThanOrEqual(0)
      expect(seasonMvp(state)?.teamId).toBe(ME)
      expect(legalSeason(state, catalog).actions).toEqual([])
    }
    expect([...used].sort()).toEqual(["midPick", "midSkip", "midSpin", "play", "swap"])
  })
})

test("start opens week 1 from ready, and from build only in Practice with six players", () => {
  expect(started("a")).toMatchObject({ phase: "between", stage: "w1", series: [] })
  const build = ready("a", { mode: "practice" })
  expect(act({ ...build, coachId: null }, { t: "start" })).toMatchObject({ phase: "between", stage: "w1" })
  expectIllegal({ ...build, slots: { ...build.slots, SUB: null } }, { t: "start" })
  expectIllegal({ ...ready("a"), phase: "build" }, { t: "start" })
  expectIllegal(started("a"), { t: "start" })
})

test.each(["closer", "giant_slayer", "bounce_back", "world_stage"] as const)(
  "a played season with %s can be rebuilt from its stored series",
  (skill) => {
    const quality = skill === "world_stage" ? 1 : 0
    const state = playUntil(started("moonrise", { skill, quality }), () => false)
    const coach10 = new Set<number>()
    for (const series of state.series) {
      const parts = series.teamIds.map((teamId) => ovrParts(state, catalog, teamId, series.id))
      expect(parts.map((list) => list.reduce((sum, part) => sum + part.value10, 0))).toEqual(series.ovr10)
      for (const part of parts.flat()) if (part.kind === "coach" && part.playerId === null) coach10.add(part.value10)

      const index = Number(series.id.split("-")[1])
      const closer = (teamId: string) => closerBonuses10(teamId === ME ? state.coachId : null, series.bestOf, catalog)
      const { ovr10, bestOf, teamIds } = series
      const games = playSeries(
        { ovr10, bestOf, gameBonuses10: [closer(teamIds[0]), closer(teamIds[1])] },
        stream("moonrise", "series", series.stageId, index),
      )
      const ratings = ([0, 1] as const).map((side) =>
        effectiveRatings(
          {
            teamId: teamIds[side],
            starters: series.lineups[side],
            coachId: teamIds[side] === ME ? state.coachId : null,
          },
          {
            seasonSeed: "moonrise",
            seasonId: "s4",
            stageId: series.stageId,
            opponentOvr10: null,
            lostPrevious: false,
          },
          catalog,
        ),
      )
      const [first, second] = ratings
      if (first === undefined || second === undefined) throw new Error("two sides expected")
      expect(series.games).toEqual(
        games.map((game, i) =>
          tellGame(
            { no: i + 1, ...game, ratings: [first, second] },
            stream("moonrise", "story", series.stageId, index, i + 1),
          ),
        ),
      )
      expect(series.winner).toBe(series.games.at(-1)?.winner)
    }
    expect([...coach10]).toEqual(skill === "closer" ? [] : [15])
  },
)

test("the table is fixed after the last week and the event seeds the finalists into different halves", () => {
  const playoffs = findRun({ quality: 1 }, "p1", () => true)
  expect(Object.values(playoffs.league)).toEqual([
    [7, 7],
    [8, 8],
    [9, 9],
  ])
  const done = playUntil(playoffs, () => false)
  expect(done.table).toEqual(playoffs.table)
  const holder = (rank: number) => Object.entries(done.league).find(([, [best]]) => best === rank)?.[0]
  const invitees = catalog.seasons.find(({ id }) => id === "s4")?.event.inviteeIds ?? []
  const [i1, i2, i3, i4, i5, i6] = stream(done.config.seasonSeed, "event").shuffle(invitees)
  expect(done.series.filter(({ stageId }) => stageId === "e1").map(({ teamIds }) => teamIds)).toEqual([
    [holder(1), i1],
    [i2, i3],
    [holder(2), i4],
    [i5, i6],
  ])
})

test("a swap changes only series of me and what follows from their results", { timeout: 60000 }, async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 0, max: 9999 }), fc.constantFrom("s1", "s3"), fc.nat(), (n, seasonId, pick) => {
      const before = act(started(`swap-${n}`, { seasonId }), { t: "play" })
      const { swaps } = legalSeason(before, catalog)
      const role = swaps[pick % swaps.length]?.role ?? "EXP"
      const swapped = act(before, { t: "swap", role })
      expect(swapped).toEqual({
        ...before,
        slots: { ...before.slots, [role]: before.slots.SUB, SUB: before.slots[role] },
      })
      const [kept, changed] = [before, swapped].map((state) => playUntil(state, () => false).series)
      const others = (list: readonly SeriesResult[] = []) => list.filter((series) => !plays(series))
      const weeks = (list: readonly SeriesResult[]) => list.filter(({ stageId }) => stageId.startsWith("w"))
      expect(weeks(others(changed))).toEqual(weeks(others(kept)))
      const rivals = new Map(others(kept).map((series) => [`${series.id} ${series.teamIds}`, series]))
      for (const series of others(changed)) {
        const twin = rivals.get(`${series.id} ${series.teamIds}`)
        if (twin !== undefined) expect(digest(series)).toBe(digest(twin))
      }
      expect(changed?.find((series) => series.stageId === "w2" && plays(series))?.lineups).not.toEqual(
        kept?.find((series) => series.stageId === "w2" && plays(series))?.lineups,
      )
    }),
    { seed: 20261229, numRuns: 25 },
  )
})

test("gain10 is the change of the next stage without the bonuses of a single series or game", () => {
  for (const { coach } of leagueTeams(catalog)) {
    const before = act({ ...started(`gain-${coach.id}`), coachId: coach.id }, { t: "play" })
    const strength = (from: RunState): number => {
      const after = act(from, { t: "play" })
      const series = after.series.find((entry) => entry.stageId === "w2" && plays(entry))
      const parts = ovrParts(after, catalog, ME, series?.id ?? "")
      return parts.reduce((sum, part) => sum + (part.kind === "coach" && !part.playerId ? 0 : part.value10), 0)
    }
    const { swaps } = legalSeason(before, catalog)
    const reserve = findPlayer(catalog, before.slots.SUB ?? "")
    expect(swaps.map(({ role }) => role)).toEqual(ROLES.filter((role) => penalty(reserve, role) !== -10))
    for (const { role, gain10 } of swaps)
      expect(gain10).toBe(strength(act(before, { t: "swap", role })) - strength(before))
  }
})

describe("swaps are illegal", () => {
  const swaps = ROLES.map((role): Action => ({ t: "swap", role }))

  test("before week 1", () => {
    const state = started("a")
    expect(legalSeason(state, catalog)).toMatchObject({ actions: ["play"], swaps: [] })
    expectIllegal(state, ...swaps)
  })

  test("into a role the reserve never played", () => {
    const state = act(started("a"), { t: "play" })
    const reserve = findPlayer(catalog, state.slots.SUB ?? "")
    const foreign = ROLES.filter((role) => role !== reserve.role && !reserve.alt.includes(role))
    expect(foreign.length).toBeGreaterThan(0)
    expectIllegal(state, ...foreign.map((role): Action => ({ t: "swap", role })))
    expect(act(state, { t: "swap", role: reserve.role }).slots[reserve.role]).toBe(reserve.id)
  })

  test("after elimination, while the season can still be played to its end", () => {
    const state = findRun({ quality: -1 }, "p1", (now) => rankOf(now) > 6)
    expect(legalSeason(state, catalog)).toMatchObject({ actions: ["play"], swaps: [] })
    expectIllegal(state, ...swaps)
    expect(playUntil(state, () => false).phase).toBe("done")
  })

  test("before a stage without a series of me, and legal again before the next one", () => {
    const state = findRun({ quality: 1 }, "p1", (now) => rankOf(now) <= 2)
    expectIllegal(state, ...swaps)
    expect(legalSeason(act(state, { t: "play" }), catalog).actions).toEqual(["play", "swap"])
  })
})

describe("the mid-season offer", () => {
  const midOffer = (mode: Mode): RunState => {
    for (let i = 0; i < 100; i++) {
      const state = playUntil(started(`mid-${i}`, { mode }), (now) => now.phase === "midOffer")
      if (state.phase === "midOffer") return state
    }
    throw new Error("no offer in 100 seeds")
  }

  test("does not exist for a top-6 team or in Practice", () => {
    const top = findRun({ quality: 1 }, "w6", (now) => rankOf(now) <= 6)
    const practice = findRun({ mode: "practice", quality: -1 }, "w6", (now) => rankOf(now) > 6)
    const playerId = leagueTeams(catalog)[0]?.players[0]?.id ?? ""
    for (const state of [top, practice]) {
      expect(state.phase).toBe("between")
      expectIllegal(state, { t: "midSpin" }, { t: "midSkip" }, { t: "midPick", playerId, slot: "SUB" })
    }
  })

  test.each(["normal", "hard"] as const)("spins once and replaces any affordable slot in %s", (mode) => {
    const offer = midOffer(mode)
    expect(legalSeason(offer, catalog).actions).toEqual(["midSpin", "midSkip"])
    expectIllegal(offer, { t: "play" }, { t: "swap", role: "EXP" })
    expect(act(offer, { t: "midSkip" })).toEqual({ ...offer, phase: "between" })

    const spun = act(offer, { t: "midSpin" })
    expectIllegal(spun, { t: "midSpin" }, { t: "play" })
    expect(act(spun, { t: "midSkip" })).toEqual({ ...spun, phase: "between", offer: null })
    const { options, budget, actions } = legalSeason(spun, catalog)
    const stop = turnWheel(spun.config.draftSeed, "mid", 0, leagueTeams(catalog), (team) => team.id === spun.offer)
    expect(spun.counters.mid).toBe(stop.next)
    expect(actions).toEqual(["midPick", "midSkip"])
    expect(budget).toBe(mode === "hard" ? budgetLeft(spun.slots, catalog) : null)

    const mine = SLOTS.map((slot) => ({ slot, player: findPlayer(catalog, spun.slots[slot] ?? "") }))
    const team = leagueTeams(catalog).find(({ id }) => id === spun.offer)
    expect(options.map(({ playerId }) => playerId)).toEqual(team?.players.map(({ id }) => id))
    for (const option of options) {
      const player = findPlayer(catalog, option.playerId)
      const known = mine.some((entry) => entry.player.personId === player.personId)
      const affordable = mine.filter(
        (entry) => mode === "normal" || price(player.rating) <= (budget ?? 0) + price(entry.player.rating),
      )
      const slots = known ? [] : affordable.map(({ slot }) => ({ slot, penalty: penalty(player, slot) }))
      expect(option).toEqual({
        playerId: player.id,
        slots,
        blocked: known ? "person" : slots.length === 0 ? "budget" : null,
        rating: player.rating,
        price: mode === "hard" ? price(player.rating) : null,
        label: null,
      })
      for (const slot of SLOTS) {
        const action: Action = { t: "midPick", playerId: player.id, slot }
        if (!slots.some((entry) => entry.slot === slot)) expectIllegal(spun, action)
        else
          expect(act(spun, action)).toEqual({
            ...spun,
            phase: "between",
            offer: null,
            slots: { ...spun.slots, [slot]: player.id },
          })
      }
    }
  })

  test("blocks a person who is already on the team and slots that cannot pay for the player", () => {
    const spun = act(midOffer("hard"), { t: "midSpin" })
    const [twin, star] = leagueTeams(catalog).find(({ id }) => id === spun.offer)?.players ?? []
    const all = leagueTeams(catalog).flatMap(({ players }) => players)
    const other = all.find((player) => player.personId === twin?.personId)
    const slots = { ...spun.slots, SUB: other?.id ?? null }
    const starOption = (starRating: number, expRating: number) => {
      const rate = (id: string, rating: number): number => {
        if (id === star?.id) return starRating
        if (id === slots.EXP) return expRating
        return Object.values(slots).includes(id) ? 84 : rating
      }
      const teams = catalog.teams.map((team) => ({
        ...team,
        players: team.players.map((player) => ({ ...player, rating: rate(player.id, player.rating) })),
      }))
      const { options } = legalSeason({ ...spun, slots }, { ...catalog, teams })
      expect(options.find(({ playerId }) => playerId === twin?.id)).toMatchObject({ blocked: "person", slots: [] })
      return options.find(({ playerId }) => playerId === star?.id)
    }
    expect(starOption(90, 90)).toMatchObject({ blocked: null, slots: [{ slot: "EXP" }], price: 13 })
    expect(starOption(95, 90)).toMatchObject({ blocked: "budget", slots: [], price: 23 })
  })
})
test("draft actions are never legal during the season", () => {
  const state = act(started("a"), { t: "play" })
  expectIllegal(state, { t: "spin" }, { t: "reroll" }, { t: "undo" }, { t: "takeCoach", coachId: "x" })
  expectIllegal(
    playUntil(state, () => false),
    { t: "play" },
    { t: "swap", role: "EXP" },
  )
})

describe("statistics", () => {
  const lineup = (key: string): Record<Role, string> => ({
    EXP: `${key}1`,
    JGL: `${key}2`,
    MID: `${key}3`,
    GOLD: `${key}4`,
    ROAM: `${key}5`,
  })
  const kill = (side: 0 | 1, killer: Role, victim: Role, assists: readonly Role[] = []): GameEvent => ({
    k: "kill",
    at: 60,
    fight: 0,
    side,
    killer,
    victim,
    assists,
  })
  const game = (winner: 0 | 1, mvp: Role, events: readonly GameEvent[] = []): GameResult => ({
    no: 1,
    winner,
    tone: "normal",
    seconds: 900,
    events,
    mvp,
  })
  const played = (mine: Record<Role, string>, ...games: readonly GameResult[]): SeriesResult => ({
    id: "w1-0",
    stageId: "w1",
    teamIds: [ME, "x"],
    ovr10: [800, 800],
    lineups: [mine, lineup("b")],
    bestOf: 3,
    games,
    winner: 0,
  })
  const withSeries = (...series: readonly SeriesResult[]): RunState => ({ ...ready("a"), series })

  test("fold every kill once and name the role played most often, ties in canonical order", () => {
    const moved = { ...lineup("a"), EXP: "a2", JGL: "a1" }
    const state = withSeries(
      played(lineup("a"), game(0, "JGL", [kill(0, "JGL", "MID", ["EXP"]), kill(1, "GOLD", "JGL")])),
      played(moved, game(1, "MID", [kill(0, "EXP", "ROAM")])),
    )
    const row = (teamId: string, playerId: string) =>
      seasonStats(state).find((entry) => entry.teamId === teamId && entry.playerId === playerId)
    const none = { kills: 0, deaths: 0, assists: 0, mvps: 0, games: 2 }
    expect(seasonStats(state)).toHaveLength(10)
    expect(row(ME, "a2")).toEqual({ ...none, teamId: ME, playerId: "a2", role: "EXP", kills: 2, deaths: 1, mvps: 1 })
    expect(row(ME, "a1")).toEqual({ ...none, teamId: ME, playerId: "a1", role: "EXP", assists: 1 })
    expect(row("x", "b3")).toEqual({ ...none, teamId: "x", playerId: "b3", role: "MID", deaths: 1, mvps: 1 })
    const more = withSeries(...state.series, played(lineup("a"), game(0, "GOLD")))
    expect(seasonStats(more).find(({ playerId }) => playerId === "a2")?.role).toBe("JGL")
  })

  test("the season MVP has the most game MVPs of me, then the higher score, then the lower id", () => {
    const mvp = (...games: readonly GameResult[]) => seasonMvp(withSeries(played(lineup("a"), ...games)))?.playerId
    expect(seasonMvp(withSeries())).toBeNull()
    expect(mvp(game(0, "ROAM"), game(0, "ROAM"), game(0, "MID", [kill(0, "MID", "EXP")]))).toBe("a5")
    expect(mvp(game(0, "ROAM"), game(0, "MID", [kill(0, "MID", "EXP")]))).toBe("a3")
    expect(mvp(game(0, "ROAM"), game(0, "MID"))).toBe("a3")
    expect(mvp(game(1, "GOLD"), game(1, "GOLD"), game(0, "ROAM"))).toBe("a5")
  })
})
