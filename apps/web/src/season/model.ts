import {
  type Action,
  type Catalog,
  findPlayer,
  type Legal,
  legal,
  ME,
  type OvrPart,
  ovrParts,
  type Place,
  type PlayerOption,
  type PlayerStat,
  penalty,
  ROLES,
  type Role,
  type RunConfig,
  type RunState,
  reduce,
  replay,
  type SeriesResult,
  type Slot,
  type Standing,
  seasonStats,
  stageIds,
} from "@moonrise/engine"
import type { BeforeAfter, BroadcastSeries, FormSteps } from "../broadcast/model.ts"
import type { RoutePath } from "../router.tsx"
import type { RunReading } from "../run.ts"
import type { MoonResult } from "../ui/moon-row.tsx"

// Nothing here decides a rule: each answer comes from running the engine forward or from the state it returns.

export type StageKind = "week" | "playoffs" | "event"

export function stageKind(stageId: string): StageKind {
  if (stageId.startsWith("w")) return "week"
  return stageId.startsWith("p") ? "playoffs" : "event"
}

export function seasonStages(state: Pick<RunState, "seasonId">, catalog: Catalog): readonly string[] {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  if (!season) throw new RangeError(`unknown season ${state.seasonId}`)
  return stageIds(season)
}

export function seasonRedirect({ status, state }: Pick<RunReading, "status" | "state">): RoutePath | null {
  switch (status) {
    case "loading":
    case "failed":
      return null
    case "none":
    case "blocked":
      return "/"
    case "ready":
      break
  }
  if (!state) return null
  switch (state.phase) {
    case "spin":
    case "pick":
    case "coachSpin":
    case "coachTake":
    case "ready":
      return state.config.mode === "practice" ? "/latihan" : "/draft"
    case "build":
      return "/latihan"
    case "between":
    case "midOffer":
    case "midPick":
    case "done":
      return null
  }
}

const isMine = ({ teamIds }: SeriesResult): boolean => teamIds.includes(ME)

export function formSteps(parts: readonly OvrPart[], lineup: Readonly<Record<Role, string>>): FormSteps {
  const of = (role: Role): number => formOf(parts, lineup[role])
  return { EXP: of("EXP"), JGL: of("JGL"), MID: of("MID"), GOLD: of("GOLD"), ROAM: of("ROAM") }
}

/** A form part counts twice in tenths, because one rating point is two tenths of OVR. */
export function formOf(parts: readonly OvrPart[], playerId: string): number {
  return parts
    .filter((part) => part.kind === "form" && part.playerId === playerId)
    .reduce((sum, part) => sum + part.value10 / 2, 0)
}

function broadcastSeries(after: RunState, catalog: Catalog, result: SeriesResult): BroadcastSeries {
  const side = (index: 0 | 1): FormSteps =>
    formSteps(ovrParts(after, catalog, result.teamIds[index], result.id), result.lineups[index])
  return { result, form: [side(0), side(1)] }
}

export interface StageBroadcastData {
  readonly stageId: string
  readonly series: readonly BroadcastSeries[]
  readonly results: readonly SeriesResult[]
  readonly table: BeforeAfter<Standing>
  readonly stats: BeforeAfter<PlayerStat>
}

export interface SavedActions {
  readonly config: RunConfig
  readonly actions: readonly Action[]
}

/** The stage with this index, rebuilt from the saved actions, so a reload shows exactly the same series. */
export function stageBroadcast({ config, actions }: SavedActions, index: number, catalog: Catalog): StageBroadcastData {
  const plays = actions.flatMap((action, at) => (action.t === "play" ? [at] : []))
  const at = plays[index]
  if (at === undefined) throw new RangeError(`stage ${index} was not played`)
  const before = replay(config, actions.slice(0, at), catalog)
  const after = reduce(before, { t: "play" }, catalog)
  if (before.stage === null) throw new RangeError("the season has no next stage")
  const played = after.series.slice(before.series.length)
  return {
    stageId: before.stage,
    series: played.filter(isMine).map((result) => broadcastSeries(after, catalog, result)),
    results: played.filter((result) => !isMine(result)),
    table: { before: before.table, after: after.table },
    stats: { before: seasonStats(before), after: seasonStats(after) },
  }
}

/** The whole season played without any further decision, used only to learn what is still to come. */
export function playToEnd(state: RunState, catalog: Catalog): RunState {
  let current = state
  while (current.phase !== "done") {
    const skipping = current.phase === "midOffer" || current.phase === "midPick"
    current = reduce(current, { t: skipping ? "midSkip" : "play" }, catalog)
  }
  return current
}

export interface Exit {
  readonly kind: "missed" | "playoffs" | "event"
  readonly place: Place
}

export interface Outlook {
  readonly moons: readonly MoonResult[]
  readonly moonTotal: number
  /** Set when "me" has no match left in this season. */
  readonly exit: Exit | null
}

const myWeeks = (series: readonly SeriesResult[]): readonly SeriesResult[] =>
  series.filter((entry) => stageKind(entry.stageId) === "week" && isMine(entry))

export function outlook(state: RunState, catalog: Catalog): Outlook {
  const end = playToEnd(state, catalog)
  const moons = myWeeks(state.series).map(
    ({ teamIds, winner }): MoonResult => (teamIds[winner] === ME ? "win" : "loss"),
  )
  const still = end.series.slice(state.series.length).some(isMine)
  return { moons, moonTotal: myWeeks(end.series).length, exit: still ? null : exitOf(state) }
}

function exitOf(state: RunState): Exit | null {
  const event = state.event[ME]
  if (event) return { kind: "event", place: event }
  const league = state.league[ME]
  if (!league) return null
  const inPlayoffs = state.series.some((series) => stageKind(series.stageId) === "playoffs" && isMine(series))
  return { kind: inPlayoffs ? "playoffs" : "missed", place: league }
}

export interface Position {
  readonly rank: number
  readonly of: number
  readonly won: number
  readonly lost: number
}

export function positionOf(table: readonly Standing[], teamId: string): Position | null {
  const index = table.findIndex((row) => row.teamId === teamId)
  const row = table[index]
  return row ? { rank: index + 1, of: table.length, won: row.won, lost: row.lost } : null
}

export interface NextMatch {
  readonly seriesId: string
  readonly opponentId: string
  readonly opponentOvr10: number
  readonly bestOf: SeriesResult["bestOf"]
}

export interface NextStage {
  /** Every series of the next stage, of which only the pairings may be shown. */
  readonly series: readonly SeriesResult[]
  readonly matches: readonly NextMatch[]
  /**
   * OVR and parts of "me" in the first match. A later match of the same week can depend on the result of the first one,
   * so it is never shown.
   */
  readonly ovr10: number | null
  readonly parts: readonly OvrPart[]
}

export function nextStage(state: RunState, catalog: Catalog): NextStage {
  const after = reduce(state, { t: "play" }, catalog)
  const series = after.series.slice(state.series.length)
  const mine = series.filter(isMine)
  const matches = mine.map(({ id, teamIds, ovr10, bestOf }): NextMatch => {
    const side = teamIds[0] === ME ? 1 : 0
    return { seriesId: id, opponentId: teamIds[side], opponentOvr10: ovr10[side], bestOf }
  })
  const first = mine[0]
  return {
    series,
    matches,
    ovr10: first ? first.ovr10[first.teamIds[0] === ME ? 0 : 1] : null,
    parts: first ? ovrParts(after, catalog, ME, first.id) : [],
  }
}

export interface SwapOffer {
  readonly role: Role
  readonly inId: string
  readonly outId: string
  readonly gain10: number
}

export function swapOffers(slots: RunState["slots"], swaps: Legal["swaps"]): readonly SwapOffer[] {
  return swaps.flatMap(({ role, gain10 }): readonly SwapOffer[] => {
    const inId = slots.SUB
    const outId = slots[role]
    return gain10 > 0 && inId !== null && outId !== null ? [{ role, inId, outId, gain10 }] : []
  })
}

export interface SwapReasons {
  readonly inForm: number
  readonly inPenalty: 0 | -1 | -10
  readonly outPenalty: 0 | -1 | -10
  /** What the swap changes beside the two players, in tenths of OVR. */
  readonly chemistry10: number
  readonly coach10: number
}

/** Everything that makes the gain of a swap, so that the numbers beside the two names add up to it. */
export function swapReasons(state: RunState, catalog: Catalog, { role, inId, outId }: SwapOffer): SwapReasons {
  const before = nextStage(state, catalog).parts
  const after = nextStage(reduce(state, { t: "swap", role }, catalog), catalog).parts
  const change = (belongs: (part: OvrPart) => boolean): number => {
    const sum = (parts: readonly OvrPart[]) => parts.filter(belongs).reduce((total, { value10 }) => total + value10, 0)
    return sum(after) - sum(before)
  }
  return {
    inForm: formOf(after, inId),
    inPenalty: penalty(findPlayer(catalog, inId), role),
    outPenalty: penalty(findPlayer(catalog, outId), role),
    chemistry10: change(({ kind }) => kind === "chemistry"),
    coach10: change(({ kind, playerId }) => kind === "coach" && playerId !== null),
  }
}

/** The form of the reserve in the next stage: the engine lists it once the reserve stands in a starting role. */
export function reserveForm(state: RunState, catalog: Catalog, swaps: Legal["swaps"]): number | null {
  const [swap] = swaps
  const reserveId = state.slots.SUB
  if (!swap || reserveId === null) return null
  const swapped = reduce(state, { t: "swap", role: swap.role }, catalog)
  return formOf(nextStage(swapped, catalog).parts, reserveId)
}

/** Changes with the stage and the line-up, so a checkpoint kept once stays closed until something changes. */
export const checkpointKey = ({ stage, slots }: Pick<RunState, "stage" | "slots">): string =>
  [stage, ...[...ROLES, "SUB" as const].map((slot) => slots[slot])].join("|")

export const baseOvr10 = (state: RunState, catalog: Catalog): number =>
  ovrParts(state, catalog, ME, null).reduce((sum, part) => sum + part.value10, 0)

export interface ReplaceChoice {
  readonly slot: Slot
  readonly penalty: 0 | -1 | -10
  readonly outId: string
  readonly ovr10: number
  /** Hard budget left after the change, or null outside Hard. */
  readonly budget: number | null
}

export function replaceChoices(state: RunState, catalog: Catalog, option: PlayerOption): readonly ReplaceChoice[] {
  return option.slots.flatMap(({ slot, penalty }): readonly ReplaceChoice[] => {
    const outId = state.slots[slot]
    if (outId === null) return []
    const after = reduce(state, { t: "midPick", playerId: option.playerId, slot }, catalog)
    return [{ slot, penalty, outId, ovr10: baseOvr10(after, catalog), budget: legal(after, catalog).budget }]
  })
}
