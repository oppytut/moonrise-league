import { legalDraft, reduceDraft, startDraft } from "./draft.ts"
import { EngineError } from "./errors.ts"
import { digest } from "./hash.ts"
import { legalSeason, reduceSeason } from "./season.ts"
import {
  type Action,
  type Catalog,
  ENGINE_VERSION,
  type Legal,
  type Mode,
  type Phase,
  type RunConfig,
  type RunState,
} from "./types.ts"

const SEED = /^[A-Za-z0-9_-]{1,64}$/
const MODES: readonly Mode[] = ["normal", "hard", "practice"]

const versions = new WeakMap<Catalog, string>()

function versionOf(catalog: Catalog): string {
  const known = versions.get(catalog) ?? digest(catalog)
  versions.set(catalog, known)
  return known
}

function isDraft(phase: Phase): boolean {
  switch (phase) {
    case "spin":
    case "pick":
    case "coachSpin":
    case "coachTake":
    case "build":
    case "ready":
      return true
    case "between":
    case "midOffer":
    case "midPick":
    case "done":
      return false
  }
}

export function createRun(config: RunConfig, catalog: Catalog): RunState {
  const { mode, draftSeed, seasonSeed, engineVersion, catalogVersion } = config
  if (!MODES.includes(mode)) throw new EngineError("BAD_CONFIG", `unknown mode ${mode}`)
  if (!SEED.test(draftSeed) || !SEED.test(seasonSeed))
    throw new EngineError("BAD_CONFIG", "a seed is 1 to 64 letters, digits, _ or -")
  if (engineVersion !== ENGINE_VERSION)
    throw new EngineError("VERSION_MISMATCH", `the run needs engine ${engineVersion}, this is ${ENGINE_VERSION}`)
  const version = versionOf(catalog)
  if (catalogVersion !== version)
    throw new EngineError("VERSION_MISMATCH", `the run needs catalog ${catalogVersion}, this is ${version}`)
  return startDraft(config, catalog)
}

export function reduce(state: RunState, action: Action, catalog: Catalog): RunState {
  return isDraft(state.phase) && action.t !== "start"
    ? reduceDraft(state, action, catalog)
    : reduceSeason(state, action, catalog)
}

export function legal(state: RunState, catalog: Catalog): Legal {
  const season = legalSeason(state, catalog)
  if (!isDraft(state.phase)) return season
  const draft = legalDraft(state, catalog)
  return { ...draft, actions: [...new Set([...draft.actions, ...season.actions])] }
}

export function replay(config: RunConfig, actions: readonly Action[], catalog: Catalog): RunState {
  return actions.reduce(
    (state, action, index) => {
      try {
        return reduce(state, action, catalog)
      } catch (error) {
        if (!(error instanceof EngineError)) throw error
        throw new EngineError(error.code, `action ${index} (${action.t}): ${error.message}`)
      }
    },
    createRun(config, catalog),
  )
}
