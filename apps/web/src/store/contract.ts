import type { Action, Catalog, RunConfig, RunState } from "@moonrise/engine"
import type { HistoryEntry, SavedRun, SeasonSummary, Settings } from "./records.ts"
import type { SaveStorage } from "./storage.ts"

export type NoticeCode =
  | "not-saved"
  | "newer-version"
  | "other-tab"
  | "run-expired"
  | "run-discarded"
  | "history-discarded"
  | "settings-discarded"

export interface StoreSnapshot {
  readonly ready: boolean
  readonly run: SavedRun | null
  readonly history: readonly HistoryEntry[]
  readonly settings: Settings
  readonly notices: readonly NoticeCode[]
}

export interface RunEngine {
  reduce(state: RunState, action: Action, catalog: Catalog): RunState
  replay(config: RunConfig, actions: readonly Action[], catalog: Catalog): RunState
}

export interface RunStoreOptions {
  readonly storage: SaveStorage
  readonly now: () => number
  readonly engine: RunEngine
}

export interface RunStart {
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly name: string
}

export interface RunStore {
  readonly ready: Promise<void>
  subscribe(listener: () => void): () => void
  getSnapshot(): StoreSnapshot
  /** The state of the current run, the same object until its actions change. Throws what the engine throws. */
  runState(catalog: Catalog): RunState | null
  begin(start: RunStart, catalog: Catalog): void
  dispatch(action: Action, catalog: Catalog): RunState
  markWatched(stages: number): void
  /** Files the current run. Does nothing for Practice, for a season already filed, or after another tab took over. */
  addHistory(summary: SeasonSummary): void
  setSettings(settings: Omit<Settings, "v">): void
  dismissNotice(code: NoticeCode): void
  /** Resolves when every change made so far was written or reported as not saved. */
  flush(): Promise<void>
}

export class StoreError extends Error {
  readonly code: "NOT_READY" | "NO_RUN"

  constructor(code: StoreError["code"], message: string) {
    super(message)
    this.name = "StoreError"
    this.code = code
  }
}
