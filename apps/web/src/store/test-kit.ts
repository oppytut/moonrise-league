import { type Action, type Catalog, EngineError, type RunConfig, type RunState } from "@moonrise/engine"
import type { RunEngine } from "./contract.ts"
import type { SeasonSummary } from "./records.ts"
import { createRunStore } from "./run-store.ts"
import { createMemoryStorage, type SaveStorage } from "./storage.ts"

export const START = 1_800_000_000_000
export const DAY = 24 * 60 * 60 * 1000

export const catalog: Catalog = { schema: 1, version: "test", kind: "sample", leagues: [], seasons: [], teams: [] }

export const config = (id: string, mode: RunConfig["mode"] = "normal"): RunConfig => ({
  mode,
  draftSeed: `draft-${id}`,
  seasonSeed: `season-${id}`,
  engineVersion: "1.0.0",
  catalogVersion: "test",
})

export const summary: SeasonSummary = {
  mode: "normal",
  kind: "sample",
  season: "Liga 4",
  place: [5, 6],
  eventPlace: null,
  won: 9,
  lost: 7,
  ovr10: 861,
  mvp: "Arka",
  roster: [
    { slot: "EXP", name: "Arka", team: "Tim A" },
    { slot: "COACH", name: "Bima", team: "Tim B" },
  ],
  moons: [true, false],
  digest: "815b5d7c",
}

const createRun = (runConfig: RunConfig): RunState => ({
  config: runConfig,
  phase: "spin",
  seasonId: "s1",
  replacedTeamId: "t1",
  counters: { wheel: 0, coach: 0, mid: 0 },
  rerolls: 2,
  offer: null,
  slots: { EXP: null, JGL: null, MID: null, GOLD: null, ROAM: null, SUB: null },
  coachId: null,
  undo: null,
  stage: null,
  series: [],
  table: [],
  league: {},
  event: {},
})

const reduce = (state: RunState, action: Action): RunState => {
  if (action.t === "undo") throw new EngineError("ILLEGAL_ACTION", "undo is never legal here")
  return { ...state, counters: { ...state.counters, wheel: state.counters.wheel + 1 } }
}

export const engine: RunEngine = {
  reduce,
  replay(runConfig, actions, data) {
    if (runConfig.catalogVersion !== data.version) throw new EngineError("VERSION_MISMATCH", "other catalog")
    return actions.reduce(reduce, createRun(runConfig))
  },
}

export const createClock = (start = START) => {
  let time = start
  return {
    now: () => time,
    advance(ms: number) {
      time += ms
    },
  }
}

export const openStore = async (storage: SaveStorage, now: () => number = () => START) => {
  const store = createRunStore({ storage, now, engine })
  await store.ready
  return store
}

const turns = async (count: number) => {
  for (let i = 0; i < count; i++) await new Promise((resolve) => setImmediate(resolve))
}

/** Answers late, and the first write takes longest, so writes that do not wait for each other arrive reversed. */
export const createLateStorage = () => {
  const inner = createMemoryStorage()
  const arrived: { readonly key: string; readonly value: string }[] = []
  let started = 0
  let active = 0
  let mostActive = 0
  const storage: SaveStorage = {
    async load(key) {
      await turns(2)
      return inner.load(key)
    },
    async save(key, value) {
      started++
      active++
      mostActive = Math.max(mostActive, active)
      await turns(Math.max(1, 12 - started * 4))
      await inner.save(key, value)
      arrived.push({ key, value })
      active--
    },
  }
  return { storage, arrived, mostActive: () => mostActive }
}

/** One device, several tabs. A tab opened with `deaf` never hears about the others, like a frozen page. */
export const createDevice = () => {
  const inner = createMemoryStorage()
  const listeners = new Map<symbol, (key: string) => void>()
  return {
    inner,
    tab({ deaf = false } = {}): SaveStorage {
      const id = Symbol("tab")
      const port: SaveStorage = {
        load: inner.load,
        async save(key, value) {
          await inner.save(key, value)
          for (const [owner, listener] of listeners) if (owner !== id) listener(key)
        },
      }
      if (deaf) return port
      return {
        ...port,
        onExternalChange(listener) {
          listeners.set(id, listener)
          return () => listeners.delete(id)
        },
      }
    },
  }
}
