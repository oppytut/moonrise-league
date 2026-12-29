import { EngineError } from "./errors.ts"
import { stream } from "./random.ts"
import { budgetLeft, findPlayer, findTeam, leagueTeams, turnWheel } from "./roster.ts"
import { penalty, price, ratingsVisible } from "./strength.ts"
import {
  type Action,
  type Catalog,
  type Legal,
  MAX_REROLLS,
  type PlayerEntry,
  type PlayerOption,
  ROLES,
  type RunConfig,
  type RunState,
  type SeasonEntry,
  type Slot,
  type TeamSeason,
} from "./types.ts"

const SLOTS: readonly Slot[] = [...ROLES, "SUB"]
const EMPTY_SLOTS: RunState["slots"] = { EXP: null, JGL: null, MID: null, GOLD: null, ROAM: null, SUB: null }

interface Room {
  readonly open: readonly Slot[]
  readonly slotOf: ReadonlyMap<string, Slot>
  readonly highestPrice: number
}

function illegal(message: string): EngineError {
  return new EngineError("ILLEGAL_ACTION", message)
}

function openSlots(state: RunState): readonly Slot[] {
  return SLOTS.filter((slot) => state.slots[slot] === null)
}

function roomOf(state: RunState, catalog: Catalog): Room {
  const open = openSlots(state)
  const slotOf = new Map<string, Slot>()
  for (const slot of SLOTS) {
    const playerId = state.slots[slot]
    if (playerId !== null) slotOf.set(findPlayer(catalog, playerId).personId, slot)
  }
  const highestPrice =
    state.config.mode === "hard" ? budgetLeft(state.slots, catalog) - (open.length - 1) : Number.POSITIVE_INFINITY
  return { open, slotOf, highestPrice }
}

function blockedBy(player: PlayerEntry, room: Room): PlayerOption["blocked"] {
  if (room.slotOf.has(player.personId)) return "person"
  return price(player.rating) > room.highestPrice ? "budget" : null
}

function hasLegalPick(team: TeamSeason, room: Room): boolean {
  return team.players.some((player) => blockedBy(player, room) === null)
}

function practiceSlots(player: PlayerEntry, room: Room): readonly Slot[] {
  const own = room.slotOf.get(player.personId)
  return own === undefined ? SLOTS : [own]
}

function offeredTeam(state: RunState, catalog: Catalog): TeamSeason {
  if (state.offer === null) throw new RangeError("no team is on the wheel")
  return findTeam(catalog, state.offer)
}

function labelOf(rating: number): PlayerOption["label"] {
  if (rating >= 86) return "top"
  return rating >= 81 ? "mid" : "base"
}

function optionsOf(state: RunState, catalog: Catalog): readonly PlayerOption[] {
  const visible = ratingsVisible(state)
  const option = (
    player: PlayerEntry,
    slots: readonly Slot[],
    blocked: PlayerOption["blocked"] = null,
  ): PlayerOption => ({
    playerId: player.id,
    slots: slots.map((slot) => ({ slot, penalty: penalty(player, slot) })),
    blocked,
    rating: visible ? player.rating : null,
    price: visible ? price(player.rating) : null,
    label: !visible && catalog.kind === "sample" ? labelOf(player.rating) : null,
  })
  if (state.phase === "pick") {
    const room = roomOf(state, catalog)
    return offeredTeam(state, catalog).players.map((player) => {
      const blocked = blockedBy(player, room)
      return option(player, blocked === null ? room.open : [], blocked)
    })
  }
  if (state.phase === "build") {
    const room = roomOf(state, catalog)
    return leagueTeams(catalog).flatMap((team) =>
      team.players.map((player) => option(player, practiceSlots(player, room))),
    )
  }
  return []
}

function canReroll(state: RunState, catalog: Catalog): boolean {
  if (state.rerolls === 0) return false
  const others = leagueTeams(catalog).filter((team) => team.id !== state.offer)
  if (state.phase === "coachTake") return others.length > 0
  const room = roomOf(state, catalog)
  return others.some((team) => hasLegalPick(team, room))
}

function actionsOf(state: RunState, catalog: Catalog): readonly Action["t"][] {
  switch (state.phase) {
    case "spin":
    case "coachSpin":
      return state.undo === null ? ["league", "spin"] : ["league", "spin", "undo"]
    case "pick":
      return canReroll(state, catalog) ? ["league", "reroll", "pick"] : ["league", "pick"]
    case "coachTake":
      return canReroll(state, catalog) ? ["league", "reroll", "takeCoach"] : ["league", "takeCoach"]
    case "build":
      return openSlots(state).length === 0 ? ["league", "set", "setCoach", "start"] : ["league", "set", "setCoach"]
    case "ready":
      return ["league", "start"]
    case "between":
    case "midOffer":
    case "midPick":
    case "done":
      return []
  }
}

function turn(state: RunState, catalog: Catalog): RunState {
  const { counters } = state
  const { draftSeed } = state.config
  const teams = leagueTeams(catalog)
  const isOther = (team: TeamSeason): boolean => team.id !== state.offer
  if (state.phase === "coachSpin" || state.phase === "coachTake") {
    const stop = turnWheel(draftSeed, "coach", counters.coach, teams, isOther)
    const next = { ...counters, coach: stop.next }
    return { ...state, phase: "coachTake", counters: next, offer: stop.teamId, undo: null }
  }
  const room = roomOf(state, catalog)
  const allowed = (team: TeamSeason): boolean => isOther(team) && hasLegalPick(team, room)
  const stop = turnWheel(draftSeed, "wheel", counters.wheel, teams, allowed)
  return { ...state, phase: "pick", counters: { ...counters, wheel: stop.next }, offer: stop.teamId, undo: null }
}

function chooseLeague(state: RunState, seasonId: string, teamId: string, catalog: Catalog): RunState {
  const season = catalog.seasons.find((entry) => entry.id === seasonId)
  if (season === undefined || !season.teamIds.includes(teamId)) throw illegal(`no team ${teamId} in season ${seasonId}`)
  return { ...state, seasonId, replacedTeamId: teamId }
}

function pick(state: RunState, playerId: string, slot: Slot, catalog: Catalog): RunState {
  const team = offeredTeam(state, catalog)
  const player = team.players.find((entry) => entry.id === playerId)
  const room = roomOf(state, catalog)
  if (player === undefined) throw illegal(`${playerId} does not play for ${team.id}`)
  if (!room.open.includes(slot)) throw illegal(`slot ${slot} is not open`)
  const blocked = blockedBy(player, room)
  if (blocked !== null) throw illegal(`${playerId} is blocked by ${blocked}`)
  return {
    ...state,
    phase: room.open.length === 1 ? "coachSpin" : "spin",
    offer: null,
    slots: { ...state.slots, [slot]: playerId },
    undo: { slot, offer: team.id },
  }
}

function undoPick(state: RunState): RunState {
  if (state.undo === null) throw illegal("there is no pick to undo")
  const { slot, offer } = state.undo
  return { ...state, phase: "pick", offer, slots: { ...state.slots, [slot]: null }, undo: null }
}

function takeCoach(state: RunState, coachId: string, catalog: Catalog): RunState {
  if (offeredTeam(state, catalog).coach.id !== coachId) throw illegal(`coach ${coachId} is not on the wheel`)
  return { ...state, phase: "ready", offer: null, coachId }
}

function setPlayer(state: RunState, slot: Slot, playerId: string | null, catalog: Catalog): RunState {
  if (!SLOTS.includes(slot)) throw illegal(`unknown slot ${slot}`)
  if (playerId !== null) {
    const player = leagueTeams(catalog)
      .flatMap((team) => team.players)
      .find((entry) => entry.id === playerId)
    if (player === undefined) throw illegal(`${playerId} is not a league player`)
    if (!practiceSlots(player, roomOf(state, catalog)).includes(slot))
      throw illegal(`${player.personId} is already on the team`)
  }
  return { ...state, slots: { ...state.slots, [slot]: playerId } }
}

function setCoach(state: RunState, coachId: string | null, catalog: Catalog): RunState {
  if (coachId !== null && !leagueTeams(catalog).some((team) => team.coach.id === coachId))
    throw illegal(`${coachId} is not a league coach`)
  return { ...state, coachId }
}

function newestSeason(catalog: Catalog): SeasonEntry {
  return catalog.seasons.reduce((newest, season) => (season.number > newest.number ? season : newest))
}

export function drawnTeamId(draftSeed: string, season: SeasonEntry): string {
  const teamId = season.teamIds[stream(draftSeed, "replace", season.id).int(season.teamIds.length)]
  if (teamId === undefined) throw new RangeError("replace draw outside the list")
  return teamId
}

export function startDraft(config: RunConfig, catalog: Catalog): RunState {
  const season = newestSeason(catalog)
  return {
    config,
    phase: config.mode === "practice" ? "build" : "spin",
    seasonId: season.id,
    replacedTeamId: drawnTeamId(config.draftSeed, season),
    counters: { wheel: 0, coach: 0, mid: 0 },
    rerolls: MAX_REROLLS,
    offer: null,
    slots: EMPTY_SLOTS,
    coachId: null,
    undo: null,
    stage: null,
    series: [],
    table: [],
    league: {},
    event: {},
  }
}

export function reduceDraft(state: RunState, action: Action, catalog: Catalog): RunState {
  if (!actionsOf(state, catalog).includes(action.t)) throw illegal(`${action.t} is not legal in ${state.phase}`)
  switch (action.t) {
    case "league":
      return chooseLeague(state, action.seasonId, action.teamId, catalog)
    case "spin":
      return turn(state, catalog)
    case "reroll":
      return { ...turn(state, catalog), rerolls: state.rerolls - 1 }
    case "pick":
      return pick(state, action.playerId, action.slot, catalog)
    case "undo":
      return undoPick(state)
    case "takeCoach":
      return takeCoach(state, action.coachId, catalog)
    case "set":
      return setPlayer(state, action.slot, action.playerId, catalog)
    case "setCoach":
      return setCoach(state, action.coachId, catalog)
    case "start":
    case "play":
    case "swap":
    case "midSpin":
    case "midPick":
    case "midSkip":
      throw illegal(`${action.t} is not a draft action`)
  }
}

export function legalDraft(state: RunState, catalog: Catalog): Legal {
  return {
    actions: actionsOf(state, catalog),
    options: optionsOf(state, catalog),
    swaps: [],
    budget: state.config.mode === "hard" ? budgetLeft(state.slots, catalog) : null,
    openSlots: openSlots(state),
  }
}
