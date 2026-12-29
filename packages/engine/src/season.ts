import { EngineError } from "./errors.ts"
import { doubleElimination8, leaguePlayoffs, type ScheduledSeries } from "./formats.ts"
import { stream } from "./random.ts"
import { budgetLeft, findPlayer, findTeam, leagueTeams, turnWheel } from "./roster.ts"
import { buildSchedule } from "./schedule.ts"
import { playSeries } from "./series.ts"
import { rankTeams } from "./standings.ts"
import { tellGame } from "./story.ts"
import {
  closerBonuses10,
  effectiveRatings,
  entryTeam,
  lostPrevious,
  ME,
  myTeam,
  type Occasion,
  penalty,
  price,
  stageIds,
  type Team,
  teamOvr10,
} from "./strength.ts"
import {
  type Action,
  type Catalog,
  type Legal,
  type PlayerEntry,
  type PlayerOption,
  ROLES,
  type Role,
  type RunState,
  type SeasonEntry,
  type SeriesResult,
  type Slot,
} from "./types.ts"

const SLOTS: readonly Slot[] = [...ROLES, "SUB"]

/** One team in one stage; `ovr10` leaves out what depends on the opponent or the previous series. */
interface Entrant {
  readonly team: Team
  readonly lineup: Readonly<Record<Role, string>>
  readonly ratings: Readonly<Record<Role, number>>
  readonly ovr10: number
}

function illegal(state: RunState, action: Action): EngineError {
  return new EngineError("ILLEGAL_ACTION", `${action.t} is not legal in phase ${state.phase}`)
}

function seasonOf(state: RunState, catalog: Catalog): SeasonEntry {
  const season = catalog.seasons.find((entry) => entry.id === state.seasonId)
  if (season === undefined) throw new RangeError(`unknown season ${state.seasonId}`)
  return season
}

function stageOf(state: RunState): string {
  if (state.stage === null) throw new RangeError("the season has no next stage")
  return state.stage
}

function seriesOf(state: RunState, kind: "w" | "p" | "e"): readonly SeriesResult[] {
  return state.series.filter((series) => series.stageId.startsWith(kind))
}

function playoffs(state: RunState): ReturnType<typeof leaguePlayoffs> {
  const ranking = state.table.map((row) => row.teamId)
  return leaguePlayoffs(ranking, seriesOf(state, "p"))
}

function internationalEvent(state: RunState, catalog: Catalog): ReturnType<typeof doubleElimination8> {
  const finalists = [1, 2].flatMap((rank) =>
    Object.keys(state.league).filter((teamId) => state.league[teamId]?.[0] === rank),
  )
  const { inviteeIds } = seasonOf(state, catalog).event
  const invitees = stream(state.config.seasonSeed, "event").shuffle(inviteeIds)
  return doubleElimination8([...finalists, ...invitees], seriesOf(state, "e"))
}

function nextSeries(state: RunState, catalog: Catalog): readonly ScheduledSeries[] {
  const stageId = stageOf(state)
  if (stageId.startsWith("p")) return playoffs(state).next
  if (stageId.startsWith("e")) return internationalEvent(state, catalog).next
  const { teamIds } = seasonOf(state, catalog)
  const weeks = buildSchedule(teamIds, state.replacedTeamId, state.config.seasonSeed)
  return weeks.find((week) => week.stageId === stageId)?.series ?? []
}

function lineupOf({ teamId, starters }: Team): Readonly<Record<Role, string>> {
  const { EXP, JGL, MID, GOLD, ROAM } = starters
  if (EXP === null || JGL === null || MID === null || GOLD === null || ROAM === null)
    throw new RangeError(`team ${teamId} has an empty role`)
  return { EXP, JGL, MID, GOLD, ROAM }
}

function stageOccasion(state: RunState): Occasion {
  const { config, seasonId } = state
  const stageId = stageOf(state)
  return { seasonSeed: config.seasonSeed, seasonId, stageId, opponentOvr10: null, lostPrevious: false }
}

function enter(teamId: string, state: RunState, catalog: Catalog): Entrant {
  const team = teamId === ME ? myTeam(state) : entryTeam(findTeam(catalog, teamId))
  const occasion = stageOccasion(state)
  return {
    team,
    lineup: lineupOf(team),
    ratings: effectiveRatings(team, occasion, catalog),
    ovr10: teamOvr10(team, occasion, catalog),
  }
}

function playScheduled(
  { id, stageId, index, teamIds, bestOf }: ScheduledSeries,
  entrants: readonly [Entrant, Entrant],
  state: RunState,
  catalog: Catalog,
): SeriesResult {
  const { seasonSeed } = state.config
  const [first, second] = entrants
  const against10 = ({ team, ovr10 }: Entrant, opponent: Entrant): number => {
    if (team.teamId !== ME) return ovr10
    const lost = lostPrevious(state.series)
    return teamOvr10(team, { ...stageOccasion(state), opponentOvr10: opponent.ovr10, lostPrevious: lost }, catalog)
  }
  const ovr10 = [against10(first, second), against10(second, first)] as const
  const closer = ({ team }: Entrant): readonly number[] => closerBonuses10(team.coachId, bestOf, catalog)
  const played = playSeries(
    { ovr10, bestOf, gameBonuses10: [closer(first), closer(second)] },
    stream(seasonSeed, "series", stageId, index),
  )
  const ratings = [first.ratings, second.ratings] as const
  const games = played.map(({ winner, winPpm }, i) =>
    tellGame({ no: i + 1, winner, winPpm, ratings }, stream(seasonSeed, "story", stageId, index, i + 1)),
  )
  const last = played.at(-1)
  if (last === undefined) throw new RangeError(`series ${id} has no games`)
  return { id, stageId, teamIds, ovr10, lineups: [first.lineup, second.lineup], bestOf, games, winner: last.winner }
}

function withRankings(state: RunState, stageId: string, catalog: Catalog): RunState {
  if (stageId.startsWith("e")) return { ...state, event: internationalEvent(state, catalog).places }
  if (stageId.startsWith("p")) return { ...state, league: playoffs(state).places }
  const teamIds = seasonOf(state, catalog).teamIds.map((teamId) => (teamId === state.replacedTeamId ? ME : teamId))
  return { ...state, table: rankTeams(seriesOf(state, "w"), teamIds, state.config.seasonSeed) }
}

function playStage(before: RunState, catalog: Catalog): RunState {
  const stageId = stageOf(before)
  const entrants = new Map<string, Entrant>()
  const entrant = (teamId: string): Entrant => {
    const known = entrants.get(teamId) ?? enter(teamId, before, catalog)
    entrants.set(teamId, known)
    return known
  }
  const series = [...before.series]
  for (const scheduled of nextSeries(before, catalog)) {
    const [first, second] = scheduled.teamIds
    series.push(playScheduled(scheduled, [entrant(first), entrant(second)], { ...before, series }, catalog))
  }
  const state = withRankings({ ...before, series }, stageId, catalog)
  const stages = stageIds(seasonOf(state, catalog))
  const stage = stages[stages.indexOf(stageId) + 1] ?? null
  if (stage === null) return { ...state, stage, phase: "done" }
  if (stage === "p1") return { ...state, stage, phase: "between", league: playoffs(state).places }
  const weeks = stages.filter((id) => id.startsWith("w")).length
  const offered =
    state.config.mode !== "practice" && stageId === `w${(weeks + 1) / 2}` && playoffs(state).places[ME] !== undefined
  return { ...state, stage, phase: offered ? "midOffer" : "between" }
}

function swapped(slots: RunState["slots"], role: Role): RunState["slots"] {
  return { ...slots, [role]: slots.SUB, SUB: slots[role] }
}

function legalSwaps(state: RunState, catalog: Catalog): Legal["swaps"] {
  const reserveId = state.slots.SUB
  if (state.series.length === 0 || reserveId === null) return []
  if (!nextSeries(state, catalog).some((series) => series.teamIds.includes(ME))) return []
  const occasion = stageOccasion(state)
  const strength10 = (slots: RunState["slots"]): number => teamOvr10(myTeam({ ...state, slots }), occasion, catalog)
  const reserve = findPlayer(catalog, reserveId)
  const now10 = strength10(state.slots)
  return ROLES.filter((role) => penalty(reserve, role) !== -10).map((role) => ({
    role,
    gain10: strength10(swapped(state.slots, role)) - now10,
  }))
}

function midOption(player: PlayerEntry, state: RunState, catalog: Catalog): PlayerOption {
  const hard = state.config.mode === "hard"
  const cost = price(player.rating)
  const left = budgetLeft(state.slots, catalog)
  const mine = SLOTS.flatMap((slot) => {
    const playerId = state.slots[slot]
    return playerId === null ? [] : [{ slot, old: findPlayer(catalog, playerId) }]
  })
  const known = mine.some(({ old }) => old.personId === player.personId)
  const slots = mine
    .filter(({ old }) => !known && (!hard || cost <= left + price(old.rating)))
    .map(({ slot }) => ({ slot, penalty: penalty(player, slot) }))
  return {
    playerId: player.id,
    slots,
    blocked: known ? "person" : slots.length === 0 ? "budget" : null,
    rating: player.rating,
    price: hard ? cost : null,
    label: null,
  }
}

function canStart({ phase, config, slots }: RunState): boolean {
  if (phase !== "ready" && !(phase === "build" && config.mode === "practice")) return false
  return SLOTS.every((slot) => slots[slot] !== null)
}

/** What the season offers: the phases "between", "midOffer", "midPick" and "done", and "start" before them. */
export function legalSeason(state: RunState, catalog: Catalog): Legal {
  const budget = state.config.mode === "hard" ? budgetLeft(state.slots, catalog) : null
  const none: Legal = { actions: [], options: [], swaps: [], budget, openSlots: [] }
  switch (state.phase) {
    case "between": {
      const swaps = legalSwaps(state, catalog)
      return { ...none, actions: swaps.length > 0 ? ["play", "swap"] : ["play"], swaps }
    }
    case "midOffer":
      return { ...none, actions: ["midSpin", "midSkip"] }
    case "midPick": {
      const players = state.offer === null ? [] : findTeam(catalog, state.offer).players
      const options = players.map((player) => midOption(player, state, catalog))
      return { ...none, actions: ["midPick", "midSkip"], options }
    }
    case "build":
    case "ready":
      return canStart(state) ? { ...none, actions: ["start"] } : none
    case "spin":
    case "pick":
    case "coachSpin":
    case "coachTake":
    case "done":
      return none
  }
}

function midSpin(state: RunState, catalog: Catalog): RunState {
  const { config, counters } = state
  const { teamId, next } = turnWheel(config.draftSeed, "mid", counters.mid, leagueTeams(catalog), (team) =>
    team.players.some((player) => midOption(player, state, catalog).blocked === null),
  )
  return { ...state, phase: "midPick", offer: teamId, counters: { ...counters, mid: next } }
}

export function reduceSeason(state: RunState, action: Action, catalog: Catalog): RunState {
  if (state.phase === "between" && action.t === "play") return playStage(state, catalog)
  const { actions, options, swaps } = legalSeason(state, catalog)
  if (!actions.includes(action.t)) throw illegal(state, action)
  switch (action.t) {
    case "start":
      return { ...state, phase: "between", stage: "w1", offer: null, undo: null }
    case "swap":
      if (!swaps.some(({ role }) => role === action.role)) throw illegal(state, action)
      return { ...state, slots: swapped(state.slots, action.role) }
    case "midSpin":
      return midSpin(state, catalog)
    case "midPick": {
      const option = options.find(({ playerId }) => playerId === action.playerId)
      if (!option?.slots.some(({ slot }) => slot === action.slot)) throw illegal(state, action)
      return { ...state, phase: "between", offer: null, slots: { ...state.slots, [action.slot]: action.playerId } }
    }
    case "midSkip":
      return { ...state, phase: "between", offer: null }
    case "play":
    case "league":
    case "spin":
    case "reroll":
    case "pick":
    case "undo":
    case "takeCoach":
    case "set":
    case "setCoach":
      throw illegal(state, action)
  }
}
