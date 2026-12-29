import { readFileSync } from "node:fs"
import * as fc from "fast-check"
import { describe, expect, test, vi } from "vitest"
import { legalDraft, reduceDraft, startDraft } from "../src/draft.ts"
import { EngineError } from "../src/errors.ts"
import { type Stream, stream } from "../src/random.ts"
import { budgetLeft, findPlayer, findTeam, leagueTeams } from "../src/roster.ts"
import { price } from "../src/strength.ts"
import {
  type Action,
  type Catalog,
  type Legal,
  type Mode,
  ROLES,
  type RunState,
  type Slot,
  type TeamSeason,
} from "../src/types.ts"

vi.setConfig({ testTimeout: 60_000 })

const sample: Catalog = JSON.parse(readFileSync(new URL("../../data/catalogs/sample.json", import.meta.url), "utf8"))
const real: Catalog = { ...sample, kind: "real" }
const teams = leagueTeams(sample)
const guests = sample.seasons.flatMap((season) => season.event.inviteeIds.map((id) => findTeam(sample, id)))
const leaguePlayers = teams.flatMap((team) => team.players)
const SLOTS: readonly Slot[] = [...ROLES, "SUB"]
const ILLEGAL = expect.objectContaining({ code: "ILLEGAL_ACTION" })
const DRAFT_ACTIONS = new Set<Action["t"]>([
  ...(["league", "spin", "reroll", "pick", "undo", "takeCoach", "set", "setCoach"] as const),
])

function begin(mode: Mode, draftSeed = "seed", catalog = sample): RunState {
  const config = { mode, draftSeed, seasonSeed: "season", engineVersion: "1", catalogVersion: "c" }
  return startDraft(config, catalog)
}

function run(state: RunState, actions: readonly Action[], catalog = sample): RunState {
  return actions.reduce((now, action) => reduceDraft(now, action, catalog), state)
}

function some<T>(rng: Stream, items: readonly T[]): T {
  const item = items[rng.int(items.length)]
  if (item === undefined) throw new RangeError("nothing to choose from")
  return item
}

function offered(state: RunState): TeamSeason {
  return findTeam(sample, state.offer ?? "")
}

function picks(legal: Legal): readonly Action[] {
  return legal.options.flatMap(({ playerId, slots }) =>
    slots.map(({ slot }) => ({ t: "pick" as const, playerId, slot })),
  )
}

function randomAction(rng: Stream, state: RunState, legal: Legal): Action {
  const names = legal.actions.filter((name) => name !== "start")
  const t = legal.actions.includes("set") && rng.int(3) > 0 ? "set" : some(rng, names)
  const season = some(rng, sample.seasons)
  const option = legal.options.length > 0 ? some(rng, legal.options) : null
  if (t === "league") return { t, seasonId: season.id, teamId: some(rng, season.teamIds) }
  if (t === "pick") return some(rng, picks(legal))
  if (t === "takeCoach") return { t, coachId: offered(state).coach.id }
  if (t === "setCoach") return { t, coachId: rng.int(3) === 0 ? null : some(rng, teams).coach.id }
  if (t === "set") {
    if (option === null || rng.int(15) === 0) return { t, slot: some(rng, SLOTS), playerId: null }
    return { t, slot: some(rng, option.slots).slot, playerId: option.playerId }
  }
  if (t === "spin" || t === "reroll" || t === "undo") return { t }
  throw new RangeError(`${t} is not a draft action`)
}

function walk(mode: Mode, seed: string, visit: (state: RunState, legal: Legal) => void = () => {}): RunState {
  const rng = stream(seed, "walk")
  let state = begin(mode, seed)
  for (let step = 0; step < 2000; step++) {
    const legal = legalDraft(state, sample)
    visit(state, legal)
    if (legal.actions.includes("start")) return state
    state = reduceDraft(state, randomAction(rng, state, legal), sample)
  }
  throw new RangeError(`the walk ${seed} never ended`)
}

function team(state: RunState) {
  return SLOTS.flatMap((slot) => {
    const playerId = state.slots[slot]
    return playerId === null ? [] : [findPlayer(sample, playerId)]
  })
}

function pickFirst(state: RunState): RunState {
  const action = picks(legalDraft(state, sample))[0]
  if (action === undefined) throw new RangeError("no legal pick")
  return reduceDraft(state, action, sample)
}

function sixPicks(mode: Mode, seed = "seed"): RunState {
  let state = begin(mode, seed)
  while (state.phase === "spin") state = pickFirst(run(state, [{ t: "spin" }]))
  return state
}

function offers(state: RunState, legal: Legal, action: Action): boolean {
  if (!legal.actions.includes(action.t)) return false
  switch (action.t) {
    case "league":
      return sample.seasons.some((entry) => entry.id === action.seasonId && entry.teamIds.includes(action.teamId))
    case "takeCoach":
      return offered(state).coach.id === action.coachId
    case "setCoach":
      return action.coachId === null || teams.some((entry) => entry.coach.id === action.coachId)
    case "pick":
    case "set":
      if (action.playerId === null) return true
      return legal.options.some(
        ({ playerId, slots }) => playerId === action.playerId && slots.some(({ slot }) => slot === action.slot),
      )
    default:
      return DRAFT_ACTIONS.has(action.t)
  }
}

function anyActions(rng: Stream, state: RunState): readonly Action[] {
  const near = state.offer === null ? some(rng, teams) : offered(state)
  const held = team(state)
  const known = held.length === 0 ? null : some(rng, held).personId
  const mates = leaguePlayers.filter((player) => player.personId === known).slice(0, 2)
  const people = [some(rng, near.players), some(rng, leaguePlayers), some(rng, some(rng, guests).players), ...mates]
  const coaches = [near.coach.id, some(rng, teams).coach.id, some(rng, guests).coach.id, "nobody"]
  return [
    { t: "league", seasonId: some(rng, sample.seasons).id, teamId: some(rng, [...teams, ...guests]).id },
    { t: "league", seasonId: "nowhere", teamId: some(rng, teams).id },
    ...(["spin", "reroll", "undo", "play", "midSpin", "midSkip"] as const).map((t) => ({ t })),
    ...people.flatMap(({ id: playerId }) =>
      SLOTS.flatMap((slot) => [
        { t: "pick" as const, playerId, slot },
        { t: "set" as const, playerId, slot },
        { t: "midPick" as const, playerId, slot },
      ]),
    ),
    ...coaches.flatMap((coachId) => [
      { t: "takeCoach" as const, coachId },
      { t: "setCoach" as const, coachId },
    ]),
    { t: "set", slot: some(rng, SLOTS), playerId: null },
    { t: "setCoach", coachId: null },
    { t: "swap", role: some(rng, ROLES) },
  ]
}

function works(state: RunState, action: Action): boolean {
  try {
    reduceDraft(state, action, sample)
    return true
  } catch (error) {
    if (error instanceof EngineError && error.code === "ILLEGAL_ACTION") return false
    throw error
  }
}

describe("random legal walks", () => {
  test.each(["normal", "hard", "practice"] as const)("2000 %s walks end with a legal team", (mode) => {
    for (let i = 0; i < 2000; i++) {
      const end = walk(mode, `${mode}-${i}`)
      expect(end.phase).toBe(mode === "practice" ? "build" : "ready")
      expect(new Set(team(end).map((player) => player.personId)).size).toBe(6)
      if (mode === "hard") expect(team(end).reduce((sum, { rating }) => sum + price(rating), 0)).toBeLessThanOrEqual(40)
      if (mode !== "practice") expect(end).toMatchObject({ offer: null, undo: null, coachId: expect.any(String) })
    }
  })

  test.each(["normal", "hard", "practice"] as const)("%s: an action works exactly when it is offered", async (mode) => {
    await fc.assert(
      fc.property(fc.stringMatching(/^[a-z0-9]{8}$/), (seed) => {
        const rng = stream(seed, "probe")
        walk(mode, seed, (state, legal) => {
          const wrong = anyActions(rng, state).filter((action) => works(state, action) !== offers(state, legal, action))
          expect(wrong).toEqual([])
          expect(state.undo !== null).toBe(legal.actions.includes("undo"))
        })
      }),
      { seed: 12, numRuns: 25 },
    )
  })

  test("no action changes the state it starts from", () => {
    for (const mode of ["normal", "hard", "practice"] as const) {
      const seen: { state: RunState; copy: RunState }[] = []
      walk(mode, "frozen", (state) => seen.push({ state, copy: structuredClone(state) }))
      for (const { state, copy } of seen) expect(state).toEqual(copy)
    }
  })
})

describe("the start", () => {
  test("a run starts empty, in the newest season, replacing the drawn team", () => {
    const newest = sample.seasons.find((season) => season.id === "s4")
    const drawn = newest?.teamIds[stream("seed", "replace", "s4").int(9)]
    const state = begin("normal")
    expect(state).toEqual({
      ...{ config: state.config, phase: "spin", seasonId: "s4", replacedTeamId: drawn, rerolls: 2 },
      ...{ counters: { wheel: 0, coach: 0, mid: 0 }, offer: null, coachId: null, undo: null, stage: null },
      slots: { EXP: null, JGL: null, MID: null, GOLD: null, ROAM: null, SUB: null },
      ...{ series: [], table: [], league: {}, event: {} },
    })
    expect(begin("hard").phase).toBe("spin")
    expect(begin("practice").phase).toBe("build")
  })

  test("of two seasons with the highest number the first in the catalog wins", () => {
    const seasons = sample.seasons.map((season) => ({ ...season, number: season.id === "s1" ? 1 : 7 }))
    expect(begin("normal", "seed", { ...sample, seasons }).seasonId).toBe("s2")
  })

  test("the league can change until the start and changes nothing else", () => {
    const league: Action = { t: "league", seasonId: "s1", teamId: "s1-rimba-tujuh" }
    const picked = pickFirst(run(begin("normal"), [{ t: "spin" }]))
    const changed = run(picked, [league])
    expect(changed).toEqual({ ...picked, seasonId: "s1", replacedTeamId: "s1-rimba-tujuh" })
    expect(run(changed, [{ t: "undo" }]).phase).toBe("pick")
    expect(() => run(picked, [{ ...league, seasonId: "s2" }])).toThrow(ILLEGAL)
  })
})

describe("the wheels", () => {
  test("draw n gives the same team whatever was picked before", () => {
    for (let i = 0; i < 300; i++) {
      const seed = `draw-${i}`
      for (const mode of ["normal", "hard"] as const) {
        walk(mode, seed, ({ phase, offer, counters }) => {
          if (phase !== "pick" && phase !== "coachTake") return
          const [topic, n] =
            phase === "pick" ? (["wheel", counters.wheel] as const) : (["coach", counters.coach] as const)
          expect(offer).toBe(teams[stream(seed, topic, n - 1).int(teams.length)]?.id)
        })
      }
    }
  })

  test("a reroll never repeats the team it replaced, on both wheels", () => {
    for (let i = 0; i < 500; i++) {
      for (const from of [begin("hard", `again-${i}`), sixPicks("hard", `again-${i}`)]) {
        const first = run(from, [{ t: "spin" }])
        const second = run(first, [{ t: "reroll" }])
        const third = run(second, [{ t: "reroll" }])
        expect(second.offer).not.toBe(first.offer)
        expect(third.offer).not.toBe(second.offer)
        expect([second.rerolls, third.rerolls, third.phase]).toEqual([1, 0, first.phase])
      }
    }
  })

  test("the two wheels share the two rerolls and a third one is illegal", () => {
    const once = run(begin("normal"), [{ t: "spin" }, { t: "reroll" }])
    const twice = run(once, [{ t: "reroll" }])
    expect(legalDraft(twice, sample).actions).toEqual(["league", "pick"])
    expect(() => run(twice, [{ t: "reroll" }])).toThrow(ILLEGAL)
    let state = pickFirst(once)
    while (state.phase === "spin") state = pickFirst(run(state, [{ t: "spin" }]))
    const coach = run(state, [{ t: "spin" }, { t: "reroll" }])
    expect(coach).toMatchObject({ phase: "coachTake", rerolls: 0 })
    expect(() => run(coach, [{ t: "reroll" }])).toThrow(ILLEGAL)
  })

  test("teams without a legal pick are skipped, and a reroll needs another team", () => {
    const keep = ["s1-badai-selatan", "s1-gerbong-utara"]
    const rated = (id: string, rating: number): TeamSeason => {
      const entry = findTeam(sample, id)
      return { ...entry, players: entry.players.map((player) => ({ ...player, rating })) }
    }
    const season = sample.seasons.find((entry) => entry.id === "s1")
    if (season === undefined) throw new RangeError("the sample has no season s1")
    const two: Catalog = {
      ...sample,
      seasons: [{ ...season, teamIds: keep }],
      teams: [rated("s1-badai-selatan", 70), rated("s1-gerbong-utara", 95)],
    }
    const spun = Array.from({ length: 20 }, (_, i) => run(begin("hard", `two-${i}`, two), [{ t: "spin" }], two))
    const rich = spun.filter((state) => state.offer === "s1-gerbong-utara")
    expect(rich.length).toBeGreaterThan(0)
    for (const state of rich) {
      expect(legalDraft(state, two).actions).toContain("reroll")
      const pick: Action = { t: "pick", playerId: legalDraft(state, two).options[0]?.playerId ?? "", slot: "SUB" }
      const next = run(state, [pick, { t: "spin" }], two)
      expect(next.offer).toBe("s1-badai-selatan")
      expect(legalDraft(next, two).actions).toEqual(["league", "pick"])
      expect(() => run(next, [{ t: "reroll" }], two)).toThrow(ILLEGAL)
    }
  })
})

describe("picks", () => {
  test("undo goes back one step to the same team, without giving the draw back", () => {
    const offer = run(begin("normal"), [{ t: "spin" }])
    const back = run(pickFirst(offer), [{ t: "undo" }])
    expect(back).toEqual(offer)
    expect(() => run(back, [{ t: "undo" }])).toThrow(ILLEGAL)
    expect(() => run(pickFirst(offer), [{ t: "spin" }, { t: "undo" }])).toThrow(ILLEGAL)
  })

  test("the sixth pick can be undone until the coach wheel spins, never in ready", () => {
    const six = sixPicks("normal")
    expect(six.phase).toBe("coachSpin")
    expect(run(six, [{ t: "undo" }]).phase).toBe("pick")
    const coach = run(six, [{ t: "spin" }])
    expect(() => run(coach, [{ t: "undo" }])).toThrow(ILLEGAL)
    const ready = run(coach, [{ t: "takeCoach", coachId: offered(coach).coach.id }])
    expect(legalDraft(ready, sample)).toMatchObject({ actions: ["league", "start"], options: [], openSlots: [] })
    expect(() => run(ready, [{ t: "undo" }])).toThrow(ILLEGAL)
  })

  test("a filled slot and a person who is already on the team are illegal", () => {
    let duplicates = 0
    for (let i = 0; i < 50; i++) {
      walk("normal", `twice-${i}`, (state, legal) => {
        if (state.phase !== "pick") return
        const persons = new Set(team(state).map((player) => player.personId))
        for (const { id, personId } of offered(state).players) {
          const option = legal.options.find(({ playerId }) => playerId === id)
          expect(option?.blocked).toBe(persons.has(personId) ? "person" : null)
          expect(option?.slots.map(({ slot }) => slot)).toEqual(persons.has(personId) ? [] : legal.openSlots)
          for (const slot of SLOTS.filter((one) => persons.has(personId) || state.slots[one] !== null)) {
            expect(() => run(state, [{ t: "pick", playerId: id, slot }])).toThrow(ILLEGAL)
            if (persons.has(personId)) duplicates++
          }
        }
      })
    }
    expect(duplicates).toBeGreaterThan(0)
  })

  test("a Hard pick must leave one point for every other open slot", () => {
    const reasons = new Set<string | null>()
    for (let i = 0; i < 200; i++) {
      walk("hard", `price-${i}`, (state, legal) => {
        expect(legal.budget).toBe(budgetLeft(state.slots, sample))
        const persons = new Set(team(state).map((player) => player.personId))
        const most = budgetLeft(state.slots, sample) - (legal.openSlots.length - 1)
        for (const option of legal.options) {
          const { personId, rating } = findPlayer(sample, option.playerId)
          const reason = persons.has(personId) ? "person" : price(rating) > most ? "budget" : null
          expect(option).toMatchObject({ blocked: reason, rating, price: price(rating), label: null })
          reasons.add(reason)
          if (reason === null) continue
          expect(option.slots).toEqual([])
          for (const slot of legal.openSlots)
            expect(() => run(state, [{ t: "pick", playerId: option.playerId, slot }])).toThrow(ILLEGAL)
        }
      })
    }
    expect(reasons).toEqual(new Set([null, "person", "budget"]))
  })

  test("500 Hard drafts that always buy the most expensive legal player finish", () => {
    for (let i = 0; i < 500; i++) {
      let state = begin("hard", `greedy-${i}`)
      while (state.phase === "spin") {
        state = run(state, [{ t: "spin" }])
        const { options, openSlots } = legalDraft(state, sample)
        const dearest = options
          .filter(({ blocked }) => blocked === null)
          .sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0]
        const slot = openSlots[0]
        if (dearest === undefined || slot === undefined) throw new RangeError("dead end")
        state = run(state, [{ t: "pick", playerId: dearest.playerId, slot }])
      }
      expect(state.phase).toBe("coachSpin")
      expect(budgetLeft(state.slots, sample)).toBeGreaterThanOrEqual(0)
    }
  })
})

describe("hidden ratings", () => {
  test("Normal and Practice show no rating and no price, only a label for the sample", () => {
    const labels = new Set<string | null>()
    for (const state of [...Array(40).keys()]
      .map((i) => run(begin("normal", `hide-${i}`), [{ t: "spin" }]))
      .concat(begin("practice"))) {
      expect(legalDraft(state, sample).budget).toBeNull()
      for (const option of legalDraft(state, sample).options) {
        const { rating } = findPlayer(sample, option.playerId)
        const label = rating >= 86 ? "top" : rating >= 81 ? "mid" : "base"
        expect(option).toMatchObject({ rating: null, price: null, label })
        labels.add(label)
      }
      for (const option of legalDraft(state, real).options)
        expect(option).toMatchObject({ rating: null, price: null, label: null })
    }
    expect(labels).toEqual(new Set(["top", "mid", "base"]))
  })

  test("penalties are shown for every open slot", () => {
    const { options } = legalDraft(begin("practice"), sample)
    const option = options.find(({ playerId }) => playerId === "s1-bsl-sliwer")
    const expected = { EXP: 0, JGL: -10, MID: -1, GOLD: -10, ROAM: -10, SUB: 0 }
    expect(option?.slots).toEqual(SLOTS.map((slot) => ({ slot, penalty: expected[slot] })))
  })
})

describe("Practice", () => {
  const full = teams[0]?.players
    .slice(0, 6)
    .map(({ id: playerId }, i) => ({ t: "set" as const, slot: SLOTS[i] ?? "SUB", playerId }))

  test("six players make the start legal, a coach is optional, null empties a slot", () => {
    const six = run(begin("practice"), full ?? [])
    expect(legalDraft(six, sample).actions).toEqual(["league", "set", "setCoach", "start"])
    expect(legalDraft(six, sample).options).toHaveLength(leaguePlayers.length)
    const five = run(six, [{ t: "set", slot: "MID", playerId: null }])
    expect(legalDraft(five, sample)).toMatchObject({ actions: ["league", "set", "setCoach"], openSlots: ["MID"] })
    const coached = run(five, [{ t: "setCoach", coachId: "s1-bsl-coach" }])
    expect(coached.coachId).toBe("s1-bsl-coach")
    expect(run(coached, [{ t: "setCoach", coachId: null }]).coachId).toBeNull()
  })

  test("a person can change season in the own slot but never fill a second one", () => {
    const [first, second] = leaguePlayers.filter(({ personId }) => personId === "sliwer")
    if (first === undefined || second === undefined) throw new RangeError("the sample lost its returning player")
    const state = run(begin("practice"), [{ t: "set", slot: "EXP", playerId: first.id }])
    const option = legalDraft(state, sample).options.find(({ playerId }) => playerId === second.id)
    expect(option?.slots.map(({ slot }) => slot)).toEqual(["EXP"])
    expect(run(state, [{ t: "set", slot: "EXP", playerId: second.id }]).slots.EXP).toBe(second.id)
    expect(() => run(state, [{ t: "set", slot: "MID", playerId: second.id }])).toThrow(ILLEGAL)
  })
})
