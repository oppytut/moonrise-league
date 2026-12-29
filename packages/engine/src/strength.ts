import { stream } from "./random.ts"
import {
  type Catalog,
  type OvrPart,
  type Phase,
  type PlayerEntry,
  ROLES,
  type Role,
  type RunState,
  type SeasonEntry,
  type SeriesResult,
  type SkillId,
  type Slot,
  type TeamSeason,
} from "./types.ts"

export const ME = "me"

const FORM_STEPS: readonly number[] = [
  -3, -2, -2, -2, -1, -1, -1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3,
]
const FORM_LIMIT = 4
const MIN_RATING = 40
const MAX_RATING = 99
const MAX_CHEMISTRY = 6
const COHESION10 = 10
const HIDDEN_PHASES: ReadonlySet<Phase> = new Set(["spin", "pick", "coachSpin", "coachTake", "build"])
const FINAL_STAGES = ["p1", "p2", "p3", "p4", "p5", "e1", "e2", "e3", "e4", "e5", "e6"] as const

export interface Team {
  readonly teamId: string
  readonly starters: Readonly<Record<Role, string | null>>
  readonly coachId: string | null
}

export interface Occasion {
  readonly seasonSeed: string
  readonly seasonId: string
  readonly stageId: string
  readonly opponentOvr10: number | null
  readonly lostPrevious: boolean
}

interface Coaching {
  readonly skill: SkillId | null
  readonly pupils: ReadonlySet<string>
}

const NO_COACHING: Coaching = { skill: null, pupils: new Set() }

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value))
}

function required<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new RangeError(`unknown ${what}`)
  return value
}

export function penalty(player: Pick<PlayerEntry, "role" | "alt">, slot: Slot): 0 | -1 | -10 {
  if (slot === "SUB" || slot === player.role) return 0
  return player.alt.includes(slot) ? -1 : -10
}

export function price(rating: number): number {
  if (rating <= 78) return 1
  if (rating <= 84) return 2 + Math.floor((rating - 79) / 2)
  if (rating <= 87) return rating - 80
  return 7 + 2 * (rating - 87)
}

export function chemistry(starters: readonly Pick<TeamSeason & PlayerEntry, "orgId" | "teamId">[]): number {
  let links = 0
  starters.forEach((one, i) => {
    for (const other of starters.slice(i + 1))
      if (one.orgId === other.orgId) links += one.teamId === other.teamId ? 2 : 1
  })
  return Math.min(MAX_CHEMISTRY, links)
}

export function stageIds(season: SeasonEntry): readonly string[] {
  const weeks = season.teamIds.length === 9 ? 9 : 7
  return [...Array.from({ length: weeks }, (_, i) => `w${i + 1}`), ...FINAL_STAGES]
}

export function formPath(seasonSeed: string, playerId: string, stages: number): readonly number[] {
  const rng = stream(seasonSeed, "form", playerId)
  const path: number[] = []
  let form = 0
  for (let i = 0; i < stages; i++) {
    const step = required(FORM_STEPS[rng.int(FORM_STEPS.length)], "form step")
    form = clamp(Math.trunc(form / 2) + step, -FORM_LIMIT, FORM_LIMIT)
    path.push(form)
  }
  return path
}

export function myTeam(state: Pick<RunState, "slots" | "coachId">): Team {
  return { teamId: ME, starters: state.slots, coachId: state.coachId }
}

function byRole<T>(value: (role: Role) => T): Readonly<Record<Role, T>> {
  return { EXP: value("EXP"), JGL: value("JGL"), MID: value("MID"), GOLD: value("GOLD"), ROAM: value("ROAM") }
}

export function entryTeam(team: TeamSeason): Team {
  const starters = byRole((role) => {
    const starter = team.players.find((player) => player.starter && player.role === role)
    return required(starter, `${role} starter of ${team.id}`).id
  })
  return { teamId: team.id, starters, coachId: null }
}

function byId<T extends { readonly id: string }>(items: readonly T[], id: string): T {
  const item = items.find((entry) => entry.id === id)
  return required(item, `id ${id}`)
}

type Starter = PlayerEntry & Pick<TeamSeason, "orgId">

const starterIndex = new WeakMap<Catalog, ReadonlyMap<string, Starter>>()

function findStarter(catalog: Catalog, playerId: string): Starter {
  let index = starterIndex.get(catalog)
  if (index === undefined) {
    const entries = catalog.teams.flatMap(({ orgId, players }) =>
      players.map((player) => [player.id, { ...player, orgId }] as const),
    )
    index = new Map(entries)
    starterIndex.set(catalog, index)
  }
  return required(index.get(playerId), `player ${playerId}`)
}

function coachingOf(coachId: string, catalog: Catalog): Coaching {
  const owner = catalog.teams.find((team) => team.coach.id === coachId)
  const { coach } = required(owner, `coach ${coachId}`)
  const coached = catalog.teams.filter((team) => team.coach.personId === coach.personId)
  return {
    skill: coach.skill,
    pupils: new Set(coached.flatMap((team) => team.players.map((player) => player.personId))),
  }
}

function starterParts(player: PlayerEntry, role: Role, form: number, coaching: Coaching): readonly OvrPart[] {
  const off = penalty(player, role)
  const steadied = coaching.skill === "steady_hand" && form < 0 ? Math.trunc(form / 2) : form
  const coachedForm = clamp(steadied + (coaching.pupils.has(player.personId) ? 1 : 0), -FORM_LIMIT, FORM_LIMIT)
  const scouted = coaching.skill === "talent_scout" && player.rating <= 78 ? 2 : 0
  const coach = scouted + coachedForm - form
  const open = player.rating + off + form + coach
  const part = (kind: OvrPart["kind"], rating: number): OvrPart => ({ kind, playerId: player.id, value10: 2 * rating })
  const changes = [
    part("penalty", off),
    part("form", form),
    part("coach", coach),
    part("cap", clamp(open, MIN_RATING, MAX_RATING) - open),
  ]
  return [part("player", player.rating), ...changes.filter((change) => change.value10 !== 0)]
}

function skillBonus10(skill: SkillId | null, occasion: Occasion, ovr10: number): number {
  const { stageId, opponentOvr10, lostPrevious } = occasion
  switch (skill) {
    case "fast_start":
      return stageId === "w1" || stageId === "w2" || stageId === "w3" ? 10 : 0
    case "giant_slayer":
      return opponentOvr10 !== null && opponentOvr10 - ovr10 >= 30 ? 15 : 0
    case "playoff_mode":
      return stageId.startsWith("p") ? 10 : 0
    case "bounce_back":
      return lostPrevious ? 15 : 0
    case "world_stage":
      return stageId.startsWith("e") ? 15 : 0
    case "closer":
    case "steady_hand":
    case "talent_scout":
    case null:
      return 0
  }
}

function sum10(parts: readonly OvrPart[]): number {
  return parts.reduce((sum, part) => sum + part.value10, 0)
}

function stageIndexOf(occasion: Occasion, catalog: Catalog): number {
  const index = stageIds(byId(catalog.seasons, occasion.seasonId)).indexOf(occasion.stageId)
  if (index < 0) throw new RangeError(`unknown stage ${occasion.stageId}`)
  return index
}

export function teamParts(team: Team, occasion: Occasion | null, catalog: Catalog): readonly OvrPart[] {
  const mine = team.teamId === ME
  const coaching = mine && occasion !== null && team.coachId !== null ? coachingOf(team.coachId, catalog) : NO_COACHING
  const stageIndex = occasion === null ? 0 : stageIndexOf(occasion, catalog)
  const starters = ROLES.flatMap((role) => {
    const playerId = team.starters[role]
    return playerId === null ? [] : [{ role, player: findStarter(catalog, playerId) }]
  })
  const parts = starters.flatMap(({ role, player }) => {
    const form = occasion === null ? 0 : (formPath(occasion.seasonSeed, player.id, stageIndex + 1).at(-1) ?? 0)
    return starterParts(player, role, form, coaching)
  })
  parts.push(
    mine
      ? { kind: "chemistry", playerId: null, value10: 5 * chemistry(starters.map(({ player }) => player)) }
      : { kind: "cohesion", playerId: null, value10: COHESION10 },
  )
  const bonus10 = occasion === null ? 0 : skillBonus10(coaching.skill, occasion, sum10(parts))
  if (bonus10 !== 0) parts.push({ kind: "coach", playerId: null, value10: bonus10 })
  return parts
}

export function teamOvr10(team: Team, occasion: Occasion | null, catalog: Catalog): number {
  return sum10(teamParts(team, occasion, catalog))
}

export function effectiveRatings(
  team: Team,
  occasion: Occasion | null,
  catalog: Catalog,
): Readonly<Record<Role, number>> {
  const parts = teamParts(team, occasion, catalog)
  return byRole((role) => {
    const playerId = required(team.starters[role], `${role} starter of ${team.teamId}`)
    return sum10(parts.filter((part) => part.playerId === playerId)) / 2
  })
}

export function closerBonuses10(
  coachId: string | null,
  bestOf: SeriesResult["bestOf"],
  catalog: Catalog,
): readonly number[] {
  const last = coachId !== null && coachingOf(coachId, catalog).skill === "closer" ? 20 : 0
  return Array.from({ length: bestOf }, (_, i) => (i === bestOf - 1 ? last : 0))
}

export function lostPrevious(earlier: readonly SeriesResult[]): boolean {
  const latest = earlier.findLast((series) => series.teamIds.includes(ME))
  return latest !== undefined && latest.teamIds[latest.winner] !== ME
}

export function ratingsVisible(state: RunState): boolean {
  return state.config.mode === "hard" || !HIDDEN_PHASES.has(state.phase)
}

function playedParts(state: RunState, catalog: Catalog, teamId: string, seriesId: string): readonly OvrPart[] {
  const index = state.series.findIndex((series) => series.id === seriesId)
  const series = required(state.series[index], `series ${seriesId}`)
  const side = series.teamIds.indexOf(teamId)
  const starters = required(series.lineups[side], `team ${teamId} in series ${seriesId}`)
  const occasion: Occasion = {
    seasonSeed: state.config.seasonSeed,
    seasonId: state.seasonId,
    stageId: series.stageId,
    opponentOvr10: series.ovr10[side === 0 ? 1 : 0],
    lostPrevious: lostPrevious(state.series.slice(0, index)),
  }
  return teamParts({ teamId, starters, coachId: teamId === ME ? state.coachId : null }, occasion, catalog)
}

export function ovrParts(
  state: RunState,
  catalog: Catalog,
  teamId: string,
  seriesId: string | null,
): readonly OvrPart[] {
  const current = (): Team => (teamId === ME ? myTeam(state) : entryTeam(byId(catalog.teams, teamId)))
  const parts = seriesId === null ? teamParts(current(), null, catalog) : playedParts(state, catalog, teamId, seriesId)
  if (ratingsVisible(state)) return parts
  return parts.filter((part) => part.kind === "penalty" || part.kind === "chemistry")
}

export function predictTable(state: RunState, catalog: Catalog): readonly { teamId: string; ovr10: number }[] {
  if (!ratingsVisible(state)) return []
  const rows = byId(catalog.seasons, state.seasonId).teamIds.map((teamId) => {
    const team = teamId === state.replacedTeamId ? myTeam(state) : entryTeam(byId(catalog.teams, teamId))
    return { teamId: team.teamId, ovr10: teamOvr10(team, null, catalog) }
  })
  return rows.sort((a, b) => {
    if (a.ovr10 !== b.ovr10) return b.ovr10 - a.ovr10
    if (a.teamId === ME || b.teamId === ME) return a.teamId === ME ? -1 : 1
    return a.teamId < b.teamId ? -1 : 1
  })
}
