import {
  type Action,
  type Catalog,
  createRun,
  digest,
  drawnTeamId,
  ENGINE_VERSION,
  findPlayer,
  findTeam,
  leagueTeams,
  legal,
  type Mode,
  myTeam,
  type Phase,
  type PlayerOption,
  ROLES,
  type Role,
  type RunConfig,
  type RunState,
  reduce,
  type Slot,
  stream,
  teamOvr10,
} from "../src/index.ts"

export interface PlayedRun {
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly state: RunState
}

/** Chooses one legal action; `previous` is the action that led to `state`, or `null` at the start. */
export type Bot = (state: RunState, catalog: Catalog, previous: Action | null) => Action

export type BotName = "random" | "blind" | "clue" | "sharp"

export interface PlayOptions {
  /** The run stops in the first state that matches, and in `done` when none does. */
  readonly until?: Phase | ((state: RunState) => boolean)
  /** Plays this season with the team the draft seed draws for it; without it the default league stays. */
  readonly seasonId?: string
}

export interface PracticeLineup {
  readonly slots: Readonly<Record<Slot, string>>
  readonly coachId: string
}

interface Placement {
  readonly option: PlayerOption
  readonly slot: Slot
  readonly penalty: 0 | -1 | -10
}

interface DraftStyle {
  readonly rating: (option: PlayerOption) => number
  readonly rerollBelow: number
}

const SLOTS: readonly Slot[] = [...ROLES, "SUB"]
const VALUE_PER_LINK = 2.5
const RESERVE_DISCOUNT = 8
const VALUE_PER_CREDIT = 0.55
const UNKNOWN_RATING = 82
const LABEL_RATING = { top: 88, mid: 83, base: 77 } as const

function known<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new RangeError(`no ${what}`)
  return value
}

function best<T>(items: readonly T[], value: (item: T) => number): T | undefined {
  let top: { readonly item: T; readonly value: number } | undefined
  for (const item of items) {
    const candidate = { item, value: value(item) }
    if (top === undefined || candidate.value > top.value) top = candidate
  }
  return top?.item
}

function placementsOf(state: RunState, catalog: Catalog): readonly Placement[] {
  const all = legal(state, catalog).options.flatMap((option) => option.slots.map((place) => ({ option, ...place })))
  const fitting = all.filter(({ penalty }) => penalty !== -10)
  return fitting.length > 0 ? fitting : all
}

function linksWith(playerId: string, state: RunState, catalog: Catalog): number {
  const teamOf = (id: string) => findTeam(catalog, findPlayer(catalog, id).teamId)
  const team = teamOf(playerId)
  return ROLES.reduce((links, role) => {
    const mateId = state.slots[role]
    if (mateId === null) return links
    const mate = teamOf(mateId)
    if (mate.orgId !== team.orgId) return links
    return links + (mate.id === team.id ? 2 : 1)
  }, 0)
}

function pickRandom(state: RunState, catalog: Catalog): Action {
  const placements = placementsOf(state, catalog)
  const rng = stream(state.config.draftSeed, "bot", state.counters.wheel)
  const { option, slot } = known(placements[rng.int(placements.length)], "legal pick")
  return { t: "pick", playerId: option.playerId, slot }
}

function pickByValue(state: RunState, catalog: Catalog, style: DraftStyle): Action {
  const worth = ({ option, slot, penalty }: Placement): number => {
    const rating = style.rating(option) + penalty
    if (slot === "SUB") return rating - RESERVE_DISCOUNT
    return rating + VALUE_PER_LINK * linksWith(option.playerId, state, catalog)
  }
  const choice = known(best(placementsOf(state, catalog), worth), "legal pick")
  const isWeak = choice.slot !== "SUB" && worth(choice) < style.rerollBelow
  if (isWeak && legal(state, catalog).actions.includes("reroll")) return { t: "reroll" }
  return { t: "pick", playerId: choice.option.playerId, slot: choice.slot }
}

/** The first league team of the catalog as it is: its starters, its first reserve and its coach. */
export function practiceLineup(catalog: Catalog): PracticeLineup {
  const { players, coach } = known(leagueTeams(catalog)[0], "league team")
  const starter = (role: Role): string =>
    known(
      players.find((player) => player.starter && player.role === role),
      `${role} starter`,
    ).id
  const reserve = known(
    players.find((player) => !player.starter),
    "reserve",
  )
  return {
    slots: {
      EXP: starter("EXP"),
      JGL: starter("JGL"),
      MID: starter("MID"),
      GOLD: starter("GOLD"),
      ROAM: starter("ROAM"),
      SUB: reserve.id,
    },
    coachId: coach.id,
  }
}

function build(state: RunState, catalog: Catalog): Action {
  const { slots, coachId } = practiceLineup(catalog)
  const slot = SLOTS.find((entry) => state.slots[entry] !== slots[entry])
  if (slot !== undefined) return { t: "set", slot, playerId: slots[slot] }
  return state.coachId === coachId ? { t: "start" } : { t: "setCoach", coachId }
}

function swapOrPlay(state: RunState, catalog: Catalog, previous: Action | null): Action {
  if (previous?.t === "swap") return { t: "play" }
  const swap = best(legal(state, catalog).swaps, ({ gain10 }) => gain10)
  return swap !== undefined && swap.gain10 > 0 ? { t: "swap", role: swap.role } : { t: "play" }
}

function changeOrSkip(state: RunState, catalog: Catalog): Action {
  const base10 = (slots: RunState["slots"]): number => teamOvr10(myTeam({ ...state, slots }), null, catalog)
  const changes = legal(state, catalog).options.flatMap(({ playerId, slots }) =>
    slots.map(({ slot }) => ({ playerId, slot, base10: base10({ ...state.slots, [slot]: playerId }) })),
  )
  const change = best(changes, (entry) => entry.base10)
  if (change === undefined || change.base10 <= base10(state.slots)) return { t: "midSkip" }
  return { t: "midPick", playerId: change.playerId, slot: change.slot }
}

function makeBot(pick: (state: RunState, catalog: Catalog) => Action, midOffer: "midSpin" | "midSkip"): Bot {
  return (state, catalog, previous) => {
    switch (state.phase) {
      case "spin":
      case "coachSpin":
        return { t: "spin" }
      case "pick":
        return pick(state, catalog)
      case "coachTake":
        return { t: "takeCoach", coachId: findTeam(catalog, known(state.offer, "team on the wheel")).coach.id }
      case "build":
        return build(state, catalog)
      case "ready":
        return { t: "start" }
      case "between":
        return swapOrPlay(state, catalog, previous)
      case "midOffer":
        return { t: midOffer }
      case "midPick":
        return changeOrSkip(state, catalog)
      case "done":
        throw new RangeError("the run is over")
    }
  }
}

const drafts = (style: DraftStyle): Bot => makeBot((state, catalog) => pickByValue(state, catalog, style), "midSpin")

/**
 * `blind` sees roles and clubs only, `clue` needs the strength labels of a sample catalog, and `sharp` needs visible
 * ratings and prices, so it plays Hard. In Practice every bot plays `practiceLineup`.
 */
export const bots: Readonly<Record<BotName, Bot>> = {
  random: makeBot(pickRandom, "midSkip"),
  blind: drafts({ rating: () => UNKNOWN_RATING, rerollBelow: 83 }),
  clue: drafts({ rating: ({ label }) => LABEL_RATING[known(label, "strength label")], rerollBelow: 84 }),
  sharp: drafts({
    rating: ({ rating, price }) =>
      known(rating, "visible rating") - VALUE_PER_CREDIT * known(price, "price outside Hard"),
    rerollBelow: 80,
  }),
}

export function configFor(mode: Mode, seed: string, catalog: Catalog): RunConfig {
  return {
    mode,
    draftSeed: `${seed}-draft`,
    seasonSeed: `${seed}-season`,
    engineVersion: ENGINE_VERSION,
    catalogVersion: digest(catalog),
  }
}

/** Plays a new run with a bot; the same arguments always give the same run. */
export function playRun(config: RunConfig, catalog: Catalog, bot: Bot, options: PlayOptions = {}): PlayedRun {
  const { until = "done", seasonId } = options
  const isOver = (state: RunState): boolean =>
    state.phase === "done" || (typeof until === "function" ? until(state) : state.phase === until)
  const actions: Action[] = []
  let state = createRun(config, catalog)
  const act = (action: Action): void => {
    state = reduce(state, action, catalog)
    actions.push(action)
  }
  if (seasonId !== undefined) {
    const season = known(
      catalog.seasons.find((entry) => entry.id === seasonId),
      `season ${seasonId}`,
    )
    act({ t: "league", seasonId, teamId: drawnTeamId(config.draftSeed, season) })
  }
  while (!isOver(state)) act(bot(state, catalog, actions.at(-1) ?? null))
  return { config, actions, state }
}
