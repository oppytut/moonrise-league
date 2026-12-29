import {
  type Action,
  type Catalog,
  createRun,
  digest,
  ENGINE_VERSION,
  findTeam,
  leagueTeams,
  legal,
  type Mode,
  ROLES,
  type RunConfig,
  type RunState,
  reduce,
  type Slot,
  type Stream,
  stream,
} from "../src/index.ts"

export interface PlayedRun {
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly state: RunState
}

const SLOTS: readonly Slot[] = [...ROLES, "SUB"]

function some<T>(rng: Stream, items: readonly T[]): T {
  const item = items[rng.int(items.length)]
  if (item === undefined) throw new RangeError("nothing to choose from")
  return item
}

function randomAction(state: RunState, catalog: Catalog, rng: Stream): Action {
  const { actions, options, swaps } = legal(state, catalog)
  const t = actions.includes("set") && rng.int(3) > 0 ? "set" : some(rng, actions)
  const placement = (): { readonly playerId: string; readonly slot: Slot } => {
    const { playerId, slots } = some(
      rng,
      options.filter((option) => option.slots.length > 0),
    )
    return { playerId, slot: some(rng, slots).slot }
  }
  switch (t) {
    case "league": {
      const { id: seasonId, teamIds } = some(rng, catalog.seasons)
      return { t, seasonId, teamId: some(rng, teamIds) }
    }
    case "pick":
    case "midPick":
      return { t, ...placement() }
    case "set":
      return rng.int(15) === 0 ? { t, slot: some(rng, SLOTS), playerId: null } : { t, ...placement() }
    case "takeCoach":
      return { t, coachId: findTeam(catalog, state.offer ?? "").coach.id }
    case "setCoach":
      return { t, coachId: rng.int(3) === 0 ? null : some(rng, leagueTeams(catalog)).coach.id }
    case "swap":
      return { t, role: some(rng, swaps).role }
    case "spin":
    case "reroll":
    case "undo":
    case "start":
    case "play":
    case "midSpin":
    case "midSkip":
      return { t }
  }
}

/** Plays one whole run with random legal actions; the same arguments always give the same run. */
export function randomRun(mode: Mode, seed: string, catalog: Catalog): PlayedRun {
  const rng = stream(seed, "random-run")
  const versions = { engineVersion: ENGINE_VERSION, catalogVersion: digest(catalog) }
  const config: RunConfig = { mode, draftSeed: `${seed}-draft`, seasonSeed: `${seed}-season`, ...versions }
  const actions: Action[] = []
  let state = createRun(config, catalog)
  while (state.phase !== "done") {
    const action = randomAction(state, catalog, rng)
    state = reduce(state, action, catalog)
    actions.push(action)
  }
  return { config, actions, state }
}
