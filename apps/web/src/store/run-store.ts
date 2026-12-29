import type { Action, Catalog, RunState } from "@moonrise/engine"
import {
  type NoticeCode,
  type RunStart,
  type RunStore,
  type RunStoreOptions,
  StoreError,
  type StoreSnapshot,
} from "./contract.ts"
import {
  type HistoryEntry,
  parseHistory,
  parseRun,
  parseSettings,
  type SavedRun,
  type Settings,
  stagesPlayed,
} from "./records.ts"
import { createSaveQueue } from "./save-queue.ts"
import { HISTORY_KEY, RUN_KEY, SAVE_KEYS, type SaveKey, SETTINGS_KEY } from "./storage.ts"

const RUN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000
const HISTORY_LIMIT = 20
const DEFAULT_SETTINGS: Settings = { v: 1, speed: 1, highlights: true }

const isSameSeason = (a: HistoryEntry, b: HistoryEntry): boolean =>
  a.config.draftSeed === b.config.draftSeed && a.config.seasonSeed === b.config.seasonSeed

const without = (entries: readonly HistoryEntry[], known: readonly HistoryEntry[]): readonly HistoryEntry[] =>
  entries.filter((entry) => !known.some((other) => isSameSeason(entry, other)))

const newestFirst = (newer: readonly HistoryEntry[], older: readonly HistoryEntry[]): readonly HistoryEntry[] =>
  [...newer, ...without(older, newer)].slice(0, HISTORY_LIMIT)

function decode(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    if (error instanceof SyntaxError) return undefined
    throw error
  }
}

export function createRunStore({ storage, now, engine }: RunStoreOptions): RunStore {
  const listeners = new Set<() => void>()
  const ownRunTexts = new Set<string>()
  let filed: { readonly text: string | null; readonly entries: readonly HistoryEntry[] } = { text: null, entries: [] }
  let unfiled: readonly HistoryEntry[] = []
  let unsavedSettings: Settings | null = null
  let cache: { readonly actions: readonly Action[]; readonly catalog: Catalog; readonly state: RunState } | null = null
  let snapshot: StoreSnapshot = { ready: false, run: null, history: [], settings: DEFAULT_SETTINGS, notices: [] }

  const update = (patch: Partial<StoreSnapshot>) => {
    snapshot = { ...snapshot, ...patch }
    for (const listener of listeners) listener()
  }
  const addNotice = (code: NoticeCode) => {
    if (!snapshot.notices.includes(code)) update({ notices: [...snapshot.notices, code] })
  }
  const removeNotices = (...codes: readonly NoticeCode[]) => {
    const notices = snapshot.notices.filter((code) => !codes.includes(code))
    if (notices.length < snapshot.notices.length) update({ notices })
  }

  const queue = createSaveQueue({
    storage,
    onFailure: () => addNotice("not-saved"),
    onRecovery: () => removeNotices("not-saved"),
  })
  const refuseNewer = (key: SaveKey) => {
    queue.lock(key)
    addNotice("newer-version")
  }

  const openRun = (text: string | null) => {
    if (text === null) return
    ownRunTexts.add(text)
    const parsed = parseRun(decode(text))
    if (parsed.kind === "newer") refuseNewer(RUN_KEY)
    else if (parsed.kind === "invalid") addNotice("run-discarded")
    else if (now() - parsed.value.savedAt > RUN_LIFETIME_MS) addNotice("run-expired")
    else update({ run: parsed.value })
  }

  /** True when another tab wrote the run; from then on this tab never writes again. */
  const lostRun = (text: string | null): boolean => {
    if (text === null || ownRunTexts.has(text)) return false
    queue.stop()
    addNotice("other-tab")
    return true
  }

  /** False when the stored history must not be written. A missing history is no newer one: this tab keeps its own. */
  const takeHistory = (text: string | null): boolean => {
    if (text === null || text === filed.text) return true
    const { entries, damaged, newer } = parseHistory(decode(text))
    filed = { text, entries: damaged ? newestFirst(entries, filed.entries) : entries }
    unfiled = without(unfiled, filed.entries)
    update({ history: newestFirst(unfiled, filed.entries) })
    if (damaged) addNotice("history-discarded")
    if (newer) refuseNewer(HISTORY_KEY)
    return !newer
  }

  const takeSettings = (text: string | null) => {
    if (text === null) return
    const parsed = parseSettings(decode(text))
    if (parsed.kind === "newer") refuseNewer(SETTINGS_KEY)
    else if (parsed.kind === "invalid") addNotice("settings-discarded")
    else if (unsavedSettings === null) update({ settings: parsed.value })
  }

  const writeHistory = () => {
    let written: readonly HistoryEntry[] = []
    let filing: readonly HistoryEntry[] = []
    queue.write({
      key: HISTORY_KEY,
      compose(current) {
        if (!takeHistory(current) || unfiled.length === 0) return null
        filing = unfiled
        written = newestFirst(filing, filed.entries)
        return JSON.stringify(written)
      },
      onSaved(text) {
        filed = { text, entries: written }
        unfiled = without(unfiled, filing)
      },
    })
  }

  const saveRun = (run: SavedRun) => {
    const text = JSON.stringify(run)
    queue.write({
      key: RUN_KEY,
      compose(current) {
        if (lostRun(current)) return null
        ownRunTexts.add(text)
        return text
      },
      onSaved() {
        ownRunTexts.clear()
        ownRunTexts.add(text)
      },
    })
    if (unfiled.length > 0) writeHistory()
    update({ run })
  }

  const takers: readonly (readonly [SaveKey, (text: string | null) => void])[] = [
    [HISTORY_KEY, takeHistory],
    [SETTINGS_KEY, takeSettings],
  ]
  const reloaders = new Map([...takers, [RUN_KEY, lostRun]])
  storage.onExternalChange?.((changed) => {
    const key = SAVE_KEYS.find((known) => known === changed)
    const reload = key && reloaders.get(key)
    if (reload) queue.reload(key, reload)
  })
  const ready = queue.open(new Map([...takers, [RUN_KEY, openRun]])).then(() => update({ ready: true }))

  const requireReady = () => {
    if (!snapshot.ready) throw new StoreError("NOT_READY", "await store.ready before changing anything")
  }
  const requireRun = (): SavedRun => {
    requireReady()
    if (!snapshot.run) throw new StoreError("NO_RUN", "there is no current run")
    return snapshot.run
  }

  const stateOf = ({ config, actions }: RunStart, catalog: Catalog): RunState => {
    if (cache?.actions !== actions || cache.catalog !== catalog) {
      cache = { actions, catalog, state: engine.replay(config, actions, catalog) }
    }
    return cache.state
  }

  return {
    ready,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => snapshot,
    runState: (catalog) => (snapshot.run ? stateOf(snapshot.run, catalog) : null),
    begin({ config, actions, name }, catalog) {
      requireReady()
      const start: RunStart = { config, actions: [...actions], name }
      if (actions.length > 0) stateOf(start, catalog)
      saveRun({ v: 1, savedAt: now(), ...start, watched: 0 })
      removeNotices("run-expired", "run-discarded")
    },
    dispatch(action, catalog) {
      const run = requireRun()
      const state = engine.reduce(stateOf(run, catalog), action, catalog)
      const actions = [...run.actions, action]
      cache = { actions, catalog, state }
      saveRun({ ...run, savedAt: now(), actions })
      return state
    },
    markWatched(stages) {
      const run = requireRun()
      const watched = Math.trunc(Math.min(stages, stagesPlayed(run.actions)))
      if (watched > run.watched) saveRun({ ...run, savedAt: now(), watched })
    },
    addHistory(summary) {
      const { config, actions, name } = requireRun()
      const entry: HistoryEntry = { v: 1, finishedAt: now(), config, actions, name, summary }
      if (queue.isStopped() || config.mode === "practice") return
      if (without([entry], snapshot.history).length === 0) return
      unfiled = [entry, ...unfiled]
      writeHistory()
      update({ history: newestFirst([entry], snapshot.history) })
    },
    setSettings({ speed, highlights }) {
      requireReady()
      const settings: Settings = { v: 1, speed, highlights }
      unsavedSettings = settings
      queue.write({
        key: SETTINGS_KEY,
        compose(current) {
          if (current === null || parseSettings(decode(current)).kind !== "newer") return JSON.stringify(settings)
          refuseNewer(SETTINGS_KEY)
          return null
        },
        onSaved() {
          if (unsavedSettings === settings) unsavedSettings = null
        },
      })
      update({ settings })
    },
    dismissNotice: (code) => removeNotices(code),
    flush: queue.flush,
  }
}
