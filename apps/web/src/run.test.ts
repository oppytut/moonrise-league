import { readFileSync } from "node:fs"
import {
  type Action,
  type Catalog,
  digest,
  findPlayer,
  findTeam,
  legal,
  type Mode,
  ratingsVisible,
  reduce,
  replay,
} from "@moonrise/engine"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { type PlayedRun, randomRun } from "../../../packages/engine/test/random-run.ts"
import {
  createCommands,
  fileSeason,
  practiceActions,
  type ReadyCatalog,
  runDigest,
  seasonSummary,
  teamFromActions,
  viewRun,
} from "./run.ts"
import { newConfig } from "./store/config.ts"
import { createRunStore } from "./store/run-store.ts"
import { createMemoryStorage, HISTORY_KEY, RUN_KEY, type SaveStorage } from "./store/storage.ts"

const device = vi.hoisted(() => {
  const items = new Map<string, string>()
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  })
  return items
})

vi.mock("./catalog.ts", () => ({ useCatalog: () => sample }))

vi.setConfig({ testTimeout: 60_000 })

const START = 1_800_000_000_000
const MODES: readonly Mode[] = ["normal", "hard", "practice"]
const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)
const loaded = (data: Catalog): ReadyCatalog => ({ status: "ready", catalog: data, digest: digest(data) })
const sample = loaded(catalog)
const renamed = loaded({ ...catalog, version: "edited" })

const open = async (storage: SaveStorage) => {
  const store = createRunStore({ storage, now: () => START, engine: { reduce, replay } })
  await store.ready
  return store
}
const savedText = ({ config, actions }: Pick<PlayedRun, "config" | "actions">, watched = 0) =>
  JSON.stringify({ v: 1, savedAt: START, config, actions, name: "Sari", watched })
const openWith = (run: Pick<PlayedRun, "config" | "actions">, watched = 0) =>
  open(createMemoryStorage({ [RUN_KEY]: savedText(run, watched) }))
const plays = (actions: readonly Action[]) => actions.filter(({ t }) => t === "play").length
const beforeLastPlay = ({ config, actions }: PlayedRun) => ({
  config,
  actions: actions.slice(
    0,
    actions.findLastIndex(({ t }) => t === "play"),
  ),
})

function finishedIn(seasonId: string): PlayedRun {
  for (let i = 0; i < 40; i++) {
    const run = randomRun("normal", `summary-${i}`, catalog)
    if (run.state.seasonId === seasonId) return run
  }
  throw new RangeError(`no run in ${seasonId}`)
}

const normal = randomRun("normal", "web", catalog)
const practice = randomRun("practice", "web", catalog)

describe("the team in the saved actions", () => {
  test("equals the team of the final state for 200 random runs", () => {
    for (let i = 0; i < 200; i++) {
      const { actions, state } = randomRun(MODES[i % 3] ?? "normal", `team-${i}`, catalog)
      const { slots, coachId, league } = teamFromActions(actions)
      expect({ slots, coachId }).toEqual({ slots: state.slots, coachId: state.coachId })
      if (league) expect(league).toEqual({ seasonId: state.seasonId, teamId: state.replacedTeamId })
      else expect(actions.some(({ t }) => t === "league")).toBe(false)
    }
  })

  test("an undone pick leaves its slot empty", () => {
    const actions: readonly Action[] = [
      { t: "pick", playerId: "a", slot: "MID" },
      { t: "pick", playerId: "b", slot: "SUB" },
      { t: "undo" },
    ]
    expect(teamFromActions(actions).slots).toMatchObject({ MID: "a", SUB: null })
  })

  test("goes to Practice with the same six players, coach and league, ready to start", () => {
    const league: Action = { t: "league", seasonId: "s1", teamId: "s1-rimba-tujuh" }
    const setup = practiceActions([league, ...normal.actions.filter(({ t }) => t !== "league")], sample)
    const state = replay(newConfig("practice", sample.digest), setup ?? [], catalog)
    expect(state).toMatchObject({ slots: normal.state.slots, coachId: normal.state.coachId })
    expect(state).toMatchObject({ seasonId: "s1", replacedTeamId: "s1-rimba-tujuh" })
    expect(legal(state, catalog).actions).toContain("start")
  })

  test("cannot go to Practice while incomplete or when a player or the coach left the catalog", () => {
    const { slots, coachId } = normal.state
    const without = (gone: string | null) =>
      loaded({
        ...catalog,
        teams: catalog.teams.map((team) => ({
          ...team,
          players: team.players.map((player) => (player.id === gone ? { ...player, id: "someone-else" } : player)),
          coach: team.coach.id === gone ? { ...team.coach, id: "someone-else" } : team.coach,
        })),
      })
    expect(practiceActions(normal.actions, without("nobody"))).not.toBeNull()
    expect(practiceActions(normal.actions, without(slots.SUB))).toBeNull()
    expect(practiceActions(normal.actions, without(coachId))).toBeNull()
    expect(practiceActions(normal.actions.slice(0, 3), sample)).toBeNull()
  })

  test("keeps the default league when the chosen one is gone", () => {
    const actions: readonly Action[] = [{ t: "league", seasonId: "s9", teamId: "x" }, ...practice.actions]
    const gone = practiceActions(
      actions.filter((action) => action.t !== "league" || action.seasonId === "s9"),
      sample,
    )
    expect(gone?.map(({ t }) => t)).not.toContain("league")
    expect(gone).toHaveLength(practice.state.coachId === null ? 6 : 7)
  })
})

describe("the season summary", () => {
  test.each(["s1", "s4"])("of a finished season in %s holds the engine numbers and names as text", (seasonId) => {
    const run = finishedIn(seasonId)
    const { state } = run
    const summary = seasonSummary(state, catalog)
    const season = catalog.seasons.find(({ id }) => id === seasonId)
    const matches = season?.teamIds.length === 9 ? 16 : 14
    const row = state.table.find(({ teamId }) => teamId === "me")

    expect(summary).toMatchObject({ mode: "normal", kind: "sample", place: state.league.me })
    expect(summary.season).toBe(`Liga Notmoon ${season?.number}`)
    expect(summary.eventPlace).toEqual(state.event.me ?? null)
    expect(summary.moons).toHaveLength(matches)
    expect(summary.moons.filter(Boolean)).toHaveLength(row?.won ?? -1)
    expect([summary.won, summary.lost]).toEqual([row?.won, row?.lost])
    expect(summary.roster.map(({ slot }) => slot)).toEqual(["EXP", "JGL", "MID", "GOLD", "ROAM", "SUB", "COACH"])
    const reserve = findPlayer(catalog, state.slots.SUB ?? "")
    expect(summary.roster[5]).toEqual({
      slot: "SUB",
      name: reserve.name,
      team: findTeam(catalog, reserve.teamId).name,
    })
    expect(summary.digest).toBe(runDigest(replay(run.config, run.actions, catalog)))
  })

  test("does not exist before the season is over", () => {
    const { config, actions } = beforeLastPlay(normal)
    expect(() => seasonSummary(replay(config, actions, catalog), catalog)).toThrow(RangeError)
  })
})

describe("what the screens see", () => {
  const view = (store: Awaited<ReturnType<typeof open>>, data: Parameters<typeof viewRun>[2] = sample) =>
    viewRun(store, store.getSnapshot(), data)

  test("without a run, while loading and when the catalog failed", async () => {
    const pending = createRunStore({ storage: createMemoryStorage(), now: () => START, engine: { reduce, replay } })
    expect(view(pending)).toMatchObject({ status: "loading", state: null, resume: "none" })
    await pending.ready
    expect(view(pending)).toMatchObject({ status: "none", run: null, watched: 0, resume: "none", practiceTeam: null })

    const store = await openWith(beforeLastPlay(normal), 1)
    for (const status of ["loading", "failed"] as const)
      expect(view(store, { status })).toMatchObject({ status, state: null, watched: 1, resume: "resumable" })
  })

  test("a run in progress has its state and what is legal", async () => {
    const run = beforeLastPlay(normal)
    const store = await openWith(run, 2)
    const state = replay(run.config, run.actions, catalog)
    expect(view(store)).toMatchObject({ status: "ready", state, watched: 2, resume: "resumable", error: null })
    expect(view(store).legal).toEqual(legal(state, catalog))
    expect(view(store).state).toBe(view(store).state)
  })

  test.each([
    ["another catalog", normal.config, normal.actions, renamed, "VERSION_MISMATCH"],
    ["another engine", { ...normal.config, engineVersion: "0.1.0" }, normal.actions, sample, "VERSION_MISMATCH"],
    ["an illegal action", normal.config, [...normal.actions, { t: "play" } as const], sample, "ILLEGAL_ACTION"],
  ] as const)("a run of %s is blocked and offers its team in Practice", async (_label, config, actions, data, code) => {
    const store = await openWith({ config, actions })
    const seen = view(store, data)
    expect(seen).toMatchObject({ status: "blocked", state: null, resume: "blocked", error: { code } })
    createCommands(store, data).begin("practice", seen.practiceTeam ?? [])
    expect(view(store, data)).toMatchObject({
      status: "ready",
      run: { name: "Sari", config: { mode: "practice" }, watched: 0 },
      state: { slots: normal.state.slots, coachId: normal.state.coachId },
    })
  })

  test("a finished run hides its history entry until every stage was shown, or until it cannot be resumed", async () => {
    const store = await openWith(normal, 3)
    fileSeason(store, normal.state, catalog)
    const [entry] = store.getSnapshot().history
    expect(entry?.summary.digest).toBe(runDigest(normal.state))

    expect(view(store)).toMatchObject({ resume: "resumable", history: [] })
    expect(view(store, { status: "loading" })).toMatchObject({ resume: "resumable", history: [] })
    expect(view(store, renamed)).toMatchObject({ resume: "blocked", history: [entry] })

    store.markWatched(plays(normal.actions))
    for (const data of [sample, renamed, { status: "loading" } as const])
      expect(view(store, data)).toMatchObject({ resume: "over", history: [entry] })
  })

  test("a finished Practice run is over once it was shown, without a history entry", async () => {
    const store = await openWith(practice, plays(practice.actions) - 1)
    expect(view(store).resume).toBe("resumable")
    store.markWatched(99)
    expect(view(store)).toMatchObject({ resume: "over", history: [] })
  })
})

describe("commands", () => {
  test("the dispatch that ends the season files it once, except in Practice", async () => {
    for (const run of [normal, practice]) {
      const storage = createMemoryStorage({ [RUN_KEY]: savedText(beforeLastPlay(run)) })
      const store = await open(storage)
      const { dispatch } = createCommands(store, sample)
      const state = dispatch({ t: "play" })
      expect(runDigest(state)).toBe(runDigest(run.state))
      expect(store.getSnapshot().history).toHaveLength(run === normal ? 1 : 0)
      fileSeason(store, state, catalog)
      await store.flush()
      const reopened = await open(storage)
      expect(reopened.getSnapshot().history).toHaveLength(run === normal ? 1 : 0)
    }
  })

  test("a stored finished run without an entry is filed on load, an unfinished one is not", async () => {
    const store = await openWith(normal)
    fileSeason(store, normal.state, catalog)
    expect(store.getSnapshot().history).toMatchObject([{ config: normal.config, name: "Sari" }])

    const cut = beforeLastPlay(normal)
    const running = await openWith(cut)
    fileSeason(running, replay(cut.config, cut.actions, catalog), catalog)
    expect(running.getSnapshot().history).toEqual([])
  })

  test("the state of a replaced run is never filed under the new one", async () => {
    const store = await openWith(normal)
    createCommands(store, sample).begin("normal")
    fileSeason(store, normal.state, catalog)
    expect(store.getSnapshot().history).toEqual([])
  })

  test("an illegal dispatch leaves the save untouched", async () => {
    const storage = createMemoryStorage({ [RUN_KEY]: savedText(beforeLastPlay(normal)) })
    const store = await open(storage)
    expect(() => createCommands(store, sample).dispatch({ t: "spin" })).toThrow(
      expect.objectContaining({ code: "ILLEGAL_ACTION" }),
    )
    await store.flush()
    expect(await storage.load(RUN_KEY)).toBe(savedText(beforeLastPlay(normal)))
  })

  test("begin takes the name of the run, then of the newest season, then the default", async () => {
    const storage = createMemoryStorage()
    const first = await open(storage)
    createCommands(first, sample).begin("hard")
    expect(first.getSnapshot().run).toMatchObject({ name: "Kamu", actions: [], config: { mode: "hard" } })
    createCommands(first, sample).begin("normal", [], "Tari")
    createCommands(first, sample).begin("practice")
    expect(first.getSnapshot().run?.name).toBe("Tari")

    const source = await openWith(normal)
    fileSeason(source, normal.state, catalog)
    const history = JSON.stringify(source.getSnapshot().history)
    const second = await open(createMemoryStorage({ [HISTORY_KEY]: history }))
    createCommands(second, sample).begin("normal")
    expect(second.getSnapshot().run?.name).toBe("Sari")
  })

  test("nothing changes before the catalog is loaded", async () => {
    const store = await openWith(normal)
    const { begin, dispatch } = createCommands(store, { status: "loading" })
    for (const command of [() => begin("normal"), () => dispatch({ t: "play" })])
      expect(command).toThrow(expect.objectContaining({ code: "NOT_READY" }))
    expect(store.getSnapshot().run?.config).toEqual(normal.config)
  })
})

describe("useRun", () => {
  beforeEach(() => {
    device.clear()
    vi.resetModules()
  })

  const openApp = async () => {
    const { useRun } = await import("./run.ts")
    const { appStore } = await import("./app-store.ts")
    await appStore.ready
    const read = () => {
      const seen: ReturnType<typeof useRun>[] = []
      const Reader = () => {
        seen.push(useRun())
        return null
      }
      renderToStaticMarkup(createElement(Reader))
      const [run] = seen
      if (!run) throw new RangeError("the reader did not render")
      return run
    }
    return { appStore, read }
  }

  test("a run dispatched through the hook, saved and loaded again has the same digest", async () => {
    const app = await openApp()
    app.read().begin("normal", [], "Tari")
    for (let { state, legal: offer } = app.read(); state?.phase !== "done"; { state, legal: offer } = app.read()) {
      const { dispatch } = app.read()
      const option = offer?.options.find(({ slots }) => slots.length > 0)
      const slot = option?.slots[0]?.slot
      if (offer?.actions.includes("play")) dispatch({ t: "play" })
      else if (offer?.actions.includes("start")) dispatch({ t: "start" })
      else if (offer?.actions.includes("midSkip")) dispatch({ t: "midSkip" })
      else if (offer?.actions.includes("spin")) dispatch({ t: "spin" })
      else if (state?.phase === "coachTake")
        dispatch({ t: "takeCoach", coachId: findTeam(catalog, state.offer ?? "").coach.id })
      else if (option && slot) dispatch({ t: "pick", playerId: option.playerId, slot })
      else throw new RangeError(`no way on from ${state?.phase}`)
    }
    app.read().markWatched(4)
    const before = app.read()
    await app.appStore.flush()

    vi.resetModules()
    const after = (await openApp()).read()
    if (!before.state || !after.state) throw new RangeError("the run is gone")
    expect(after.state).not.toBe(before.state)
    expect(runDigest(after.state)).toBe(runDigest(before.state))
    expect(after).toMatchObject({ watched: 4, resume: "resumable", history: [], run: { name: "Tari" } })
    expect(ratingsVisible(after.state)).toBe(true)
    expect(plays(after.run?.actions ?? [])).toBe(20)
  })
})
