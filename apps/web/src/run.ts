import {
  type Action,
  type Catalog,
  digest,
  EngineError,
  findPlayer,
  findTeam,
  type Legal,
  legal,
  ME,
  type Mode,
  myTeam,
  ROLES,
  type RunConfig,
  type RunState,
  replay,
  type Slot,
  seasonMvp,
  teamOvr10,
} from "@moonrise/engine"
import { useEffect, useMemo } from "react"
import { appStore } from "./app-store.ts"
import { type CatalogState, useCatalog } from "./catalog.ts"
import { home } from "./copy/id/home.ts"
import { newConfig } from "./store/config.ts"
import { type RunStore, StoreError, type StoreSnapshot } from "./store/contract.ts"
import {
  type HistoryEntry,
  type RosterEntry,
  type SavedRun,
  type SeasonSummary,
  stagesPlayed,
} from "./store/records.ts"
import { useStore } from "./store/use-store.ts"

const SLOTS: readonly Slot[] = [...ROLES, "SUB"]

export type ReadyCatalog = Extract<CatalogState, { status: "ready" }>

export interface SavedTeam {
  readonly slots: RunState["slots"]
  readonly coachId: string | null
  /** The league choice, or null while the run keeps the default one. */
  readonly league: { readonly seasonId: string; readonly teamId: string } | null
}

/** "blocked" means that the saved run cannot be replayed; `error` says why, and only a new run helps. */
export type RunReading =
  | {
      readonly status: "loading" | "failed" | "none"
      readonly state: null
      readonly legal: null
      readonly error: null
    }
  | { readonly status: "blocked"; readonly state: null; readonly legal: null; readonly error: Error }
  | { readonly status: "ready"; readonly state: RunState; readonly legal: Legal; readonly error: null }

/** "over" is a finished run whose every stage was shown. A run counts as resumable until the catalog proves otherwise. */
export type ResumeState = "none" | "resumable" | "blocked" | "over"

export type RunView = RunReading & {
  readonly run: SavedRun | null
  readonly watched: number
  readonly resume: ResumeState
  /** Without the entry of a finished run that can still be resumed, because it would give the ending away. */
  readonly history: readonly HistoryEntry[]
  /** Actions for `begin("practice", ...)` with the team of this run, or null when that team cannot play. */
  readonly practiceTeam: readonly Action[] | null
}

export interface RunCommands {
  readonly dispatch: (action: Action) => RunState
  readonly begin: (mode: Mode, actions?: readonly Action[], name?: string) => void
  readonly markWatched: (stages: number) => void
}

export const sameSeason = (a: { readonly config: RunConfig }, b: { readonly config: RunConfig }): boolean =>
  a.config.draftSeed === b.config.draftSeed && a.config.seasonSeed === b.config.seasonSeed

export const runDigest = ({ series, table, league, event }: RunState): string =>
  digest({ series, table, league, event })

export function teamFromActions(actions: readonly Action[]): SavedTeam {
  const slots: Record<Slot, string | null> = { EXP: null, JGL: null, MID: null, GOLD: null, ROAM: null, SUB: null }
  let coachId: string | null = null
  let league: SavedTeam["league"] = null
  let picked: Slot | null = null
  for (const action of actions) {
    switch (action.t) {
      case "league":
        league = { seasonId: action.seasonId, teamId: action.teamId }
        break
      case "pick":
        slots[action.slot] = action.playerId
        picked = action.slot
        break
      case "undo":
        if (picked !== null) slots[picked] = null
        break
      case "set":
      case "midPick":
        slots[action.slot] = action.playerId
        break
      case "swap": {
        const starter = slots[action.role]
        slots[action.role] = slots.SUB
        slots.SUB = starter
        break
      }
      case "takeCoach":
      case "setCoach":
        coachId = action.coachId
        break
      case "spin":
      case "reroll":
      case "start":
      case "play":
      case "midSpin":
      case "midSkip":
        break
    }
  }
  return { slots, coachId, league }
}

/** Rebuilds the team of saved actions for Practice, or gives null when it is incomplete or gone from the catalog. */
export function practiceActions(
  actions: readonly Action[],
  { catalog, digest }: ReadyCatalog,
): readonly Action[] | null {
  const { slots, coachId, league } = teamFromActions(actions)
  const players = SLOTS.flatMap((slot): readonly Action[] => {
    const playerId = slots[slot]
    return playerId === null ? [] : [{ t: "set", slot, playerId }]
  })
  if (players.length < SLOTS.length) return null
  const season = catalog.seasons.find(({ id }) => id === league?.seasonId)
  const setup: Action[] = [...players]
  if (league !== null && season?.teamIds.includes(league.teamId)) setup.unshift({ t: "league", ...league })
  if (coachId !== null) setup.push({ t: "setCoach", coachId })
  try {
    replay(newConfig("practice", digest), setup, catalog)
    return setup
  } catch (error) {
    if (error instanceof EngineError) return null
    throw error
  }
}

export function seasonSummary(state: RunState, catalog: Catalog): SeasonSummary {
  const place = state.league[ME]
  const row = state.table.find(({ teamId }) => teamId === ME)
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  const league = catalog.leagues.find(({ id }) => id === season?.leagueId)
  if (state.phase !== "done" || !place || !row || !season || !league) throw new RangeError("the season is not over")
  const mvp = seasonMvp(state)
  const roster = SLOTS.flatMap((slot): readonly RosterEntry[] => {
    const playerId = state.slots[slot]
    if (playerId === null) return []
    const { name, teamId } = findPlayer(catalog, playerId)
    return [{ slot, name, team: findTeam(catalog, teamId).name }]
  })
  const coached = catalog.teams.find(({ coach }) => coach.id === state.coachId)
  if (coached) roster.push({ slot: "COACH", name: coached.coach.name, team: coached.name })
  return {
    mode: state.config.mode,
    kind: catalog.kind,
    season: `${league.name} ${season.number}`,
    place,
    eventPlace: state.event[ME] ?? null,
    won: row.won,
    lost: row.lost,
    ovr10: teamOvr10(myTeam(state), null, catalog),
    mvp: mvp && findPlayer(catalog, mvp.playerId).name,
    roster,
    moons: state.series
      .filter(({ stageId, teamIds }) => stageId.startsWith("w") && teamIds.includes(ME))
      .map(({ teamIds, winner }) => teamIds[winner] === ME),
    digest: runDigest(state),
  }
}

export function resumeOf({ run, history }: Pick<StoreSnapshot, "run" | "history">, reading: RunReading): ResumeState {
  if (run === null) return "none"
  const finished = reading.state?.phase === "done" || history.some((entry) => sameSeason(entry, run))
  if (finished && run.watched >= stagesPlayed(run.actions)) return "over"
  return reading.status === "blocked" ? "blocked" : "resumable"
}

/** Adds the finished run to the history, unless it is a Practice run or already there. */
export function fileSeason(store: RunStore, state: RunState, catalog: Catalog): void {
  const { run, history } = store.getSnapshot()
  if (state.phase !== "done" || state.config.mode === "practice") return
  if (run === null || !sameSeason(run, state) || history.some((entry) => sameSeason(entry, state))) return
  store.addHistory(seasonSummary(state, catalog))
}

function readRun(store: RunStore, { ready, run }: StoreSnapshot, catalog: CatalogState): RunReading {
  const nothing = { state: null, legal: null, error: null } as const
  if (!ready) return { status: "loading", ...nothing }
  if (run === null) return { status: "none", ...nothing }
  if (catalog.status !== "ready") return { status: catalog.status, ...nothing }
  try {
    const state = store.runState(catalog.catalog)
    if (state === null) return { status: "none", ...nothing }
    return { status: "ready", state, legal: legal(state, catalog.catalog), error: null }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { status: "blocked", state: null, legal: null, error }
  }
}

export function viewRun(store: RunStore, snapshot: StoreSnapshot, catalog: CatalogState): RunView {
  const { run, history } = snapshot
  const reading = readRun(store, snapshot, catalog)
  const resume = resumeOf(snapshot, reading)
  return {
    ...reading,
    run,
    watched: run?.watched ?? 0,
    resume,
    history: run && resume === "resumable" ? history.filter((entry) => !sameSeason(entry, run)) : history,
    practiceTeam: run && catalog.status === "ready" ? practiceActions(run.actions, catalog) : null,
  }
}

export function createCommands(store: RunStore, catalog: CatalogState): RunCommands {
  const loaded = (): ReadyCatalog => {
    if (catalog.status !== "ready") throw new StoreError("NOT_READY", "the catalog is not loaded")
    return catalog
  }
  return {
    dispatch(action) {
      const { catalog: data } = loaded()
      const state = store.dispatch(action, data)
      fileSeason(store, state, data)
      return state
    },
    begin(mode, actions = [], name) {
      const { catalog: data, digest: version } = loaded()
      const { run, history } = store.getSnapshot()
      const owner = name ?? run?.name ?? history[0]?.name ?? home.name.fallback
      store.begin({ config: newConfig(mode, version), actions, name: owner }, data)
    },
    markWatched: store.markWatched,
  }
}

export function useRun(): RunView & RunCommands {
  const snapshot = useStore(appStore)
  const catalog = useCatalog()
  const view = useMemo(() => viewRun(appStore, snapshot, catalog), [snapshot, catalog])
  const commands = useMemo(() => createCommands(appStore, catalog), [catalog])
  const { state } = view
  useEffect(() => {
    if (state !== null && catalog.status === "ready") fileSeason(appStore, state, catalog.catalog)
  }, [state, catalog])
  return { ...view, ...commands }
}
