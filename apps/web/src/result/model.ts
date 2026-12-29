import {
  type Catalog,
  findPlayer,
  findTeam,
  ME,
  ovrParts,
  type Place,
  type PlayerStat,
  predictTable,
  ROLES,
  type Role,
  type RunState,
  replay,
  type SeriesResult,
  type SkillId,
  type Slot,
  type Standing,
  seasonMvp,
  seasonStats,
} from "@moonrise/engine"
import { type BroadcastNames, mySide } from "../broadcast/model.ts"
import { seriesScore } from "../broadcast/progress.ts"
import { type ReadyCatalog, seasonSummary } from "../run.ts"
import type { HistoryEntry, SavedRun, SeasonSummary } from "../store/records.ts"

export interface RosterLine {
  readonly slot: Slot | "COACH"
  readonly name: string
  readonly team: string
  readonly season?: number | undefined
  readonly rating?: number | undefined
  readonly skill?: SkillId | null | undefined
}

export interface MatchGame {
  readonly no: number
  readonly won: boolean
  readonly mvp: string
}

export interface Match {
  readonly id: string
  readonly stageId: string
  readonly bestOf: SeriesResult["bestOf"]
  readonly opponentId: string
  readonly score: readonly [mine: number, theirs: number]
  readonly won: boolean
  readonly games: readonly MatchGame[]
}

export interface TeamCard {
  readonly teamId: string
  readonly invited: boolean
  readonly ovr10: number
  readonly league: Place | null
  readonly event: Place | null
  readonly starters: readonly { readonly role: Role; readonly name: string }[]
}

export interface SeasonReport {
  readonly summary: SeasonSummary
  readonly seasonNumber: number
  readonly eventName: string
  readonly predicted: { readonly rank: number; readonly of: number }
  readonly tableRank: number
  readonly mvpGames: number
  readonly roster: readonly RosterLine[]
  readonly names: BroadcastNames
  readonly table: readonly Standing[]
  readonly leaguePlaces: readonly (readonly [teamId: string, place: Place])[]
  readonly eventPlaces: readonly (readonly [teamId: string, place: Place])[]
  readonly playoffs: readonly SeriesResult[]
  readonly event: readonly SeriesResult[]
  readonly matches: readonly Match[]
  readonly stats: readonly PlayerStat[]
  readonly teams: readonly TeamCard[]
}

export type EntryDetail =
  | { readonly kind: "full"; readonly report: SeasonReport }
  | { readonly kind: "frozen"; readonly reason: "changed" | "damaged" }

const byPlace = (places: RunState["league"]): SeasonReport["leaguePlaces"] =>
  Object.entries(places).sort(([, a], [, b]) => a[0] - b[0])

function namesOf(state: RunState, catalog: Catalog, myTeamName: string): BroadcastNames {
  const teams = catalog.teams.map(({ id, name, short }) => [id, { name, short }] as const)
  const players = catalog.teams.flatMap((team) => team.players.map(({ id, name }) => [id, name] as const))
  const coach = catalog.teams.find(({ coach }) => coach.id === state.coachId)?.coach.name ?? null
  return {
    teams: { ...Object.fromEntries(teams), [ME]: { name: myTeamName, short: myTeamName } },
    players: Object.fromEntries(players),
    coach,
  }
}

function rosterOf(state: RunState, catalog: Catalog): readonly RosterLine[] {
  const seasonNumber = (seasonId: string) => catalog.seasons.find(({ id }) => id === seasonId)?.number
  const slots: readonly Slot[] = [...ROLES, "SUB"]
  const players = slots.flatMap((slot): readonly RosterLine[] => {
    const playerId = state.slots[slot]
    if (playerId === null) return []
    const { name, rating, teamId } = findPlayer(catalog, playerId)
    const team = findTeam(catalog, teamId)
    return [{ slot, name, rating, team: team.name, season: seasonNumber(team.seasonId) }]
  })
  const coached = catalog.teams.find(({ coach }) => coach.id === state.coachId)
  if (!coached) return players
  const { name, skill } = coached.coach
  const season = seasonNumber(coached.seasonId)
  return [...players, { slot: "COACH", name, skill, team: coached.name, season }]
}

function matchesOf(state: RunState, names: BroadcastNames): readonly Match[] {
  return state.series
    .filter(({ teamIds }) => teamIds.includes(ME))
    .map((series) => {
      const side = mySide(series)
      const other = side === 0 ? 1 : 0
      const score = seriesScore(series, series.games.length)
      return {
        id: series.id,
        stageId: series.stageId,
        bestOf: series.bestOf,
        opponentId: series.teamIds[other],
        score: [score[side], score[other]],
        won: series.winner === side,
        games: series.games.map(({ no, winner, mvp }) => {
          const playerId = series.lineups[winner][mvp]
          return { no, won: winner === side, mvp: names.players[playerId] ?? playerId }
        }),
      }
    })
}

function teamsOf(state: RunState, catalog: Catalog, names: BroadcastNames): readonly TeamCard[] {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  if (!season) throw new RangeError(`unknown season ${state.seasonId}`)
  const league = season.teamIds.map((teamId) => (teamId === state.replacedTeamId ? ME : teamId))
  const card = (teamId: string, invited: boolean): TeamCard => {
    const last = state.series.findLast((series) => series.teamIds.includes(teamId))
    const lineup = last?.lineups[last.teamIds[0] === teamId ? 0 : 1]
    return {
      teamId,
      invited,
      ovr10: ovrParts(state, catalog, teamId, null).reduce((sum, part) => sum + part.value10, 0),
      league: state.league[teamId] ?? null,
      event: state.event[teamId] ?? null,
      starters: lineup ? ROLES.map((role) => ({ role, name: names.players[lineup[role]] ?? lineup[role] })) : [],
    }
  }
  const home = league.map((teamId) => card(teamId, false))
  const away = season.event.inviteeIds.map((teamId) => card(teamId, true))
  const rank = ({ league, event }: TeamCard) => league?.[0] ?? event?.[0] ?? 0
  return [...home.sort((a, b) => rank(a) - rank(b)), ...away.sort((a, b) => rank(a) - rank(b))]
}

export function seasonReport(
  run: Pick<SavedRun, "config" | "actions">,
  state: RunState,
  catalog: Catalog,
  myTeamName: string,
): SeasonReport {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  if (!season) throw new RangeError(`unknown season ${state.seasonId}`)
  const start = run.actions.findIndex(({ t }) => t === "start")
  const predicted = predictTable(replay(run.config, run.actions.slice(0, start + 1), catalog), catalog)
  const names = namesOf(state, catalog, myTeamName)
  return {
    summary: seasonSummary(state, catalog),
    seasonNumber: season.number,
    eventName: season.event.name,
    predicted: { rank: predicted.findIndex(({ teamId }) => teamId === ME) + 1, of: predicted.length },
    tableRank: state.table.findIndex(({ teamId }) => teamId === ME) + 1,
    mvpGames: seasonMvp(state)?.mvps ?? 0,
    roster: rosterOf(state, catalog),
    names,
    table: state.table,
    leaguePlaces: byPlace(state.league),
    eventPlaces: byPlace(state.event),
    playoffs: state.series.filter(({ stageId }) => stageId.startsWith("p")),
    event: state.series.filter(({ stageId }) => stageId.startsWith("e")),
    matches: matchesOf(state, names),
    stats: seasonStats(state),
    teams: teamsOf(state, catalog, names),
  }
}

export function openEntry(entry: HistoryEntry, { catalog }: ReadyCatalog, myTeamName: string): EntryDetail {
  try {
    const state = replay(entry.config, entry.actions, catalog)
    const report = seasonReport(entry, state, catalog, myTeamName)
    return report.summary.digest === entry.summary.digest
      ? { kind: "full", report }
      : { kind: "frozen", reason: "changed" }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    const changed = "code" in error && error.code === "VERSION_MISMATCH"
    return { kind: "frozen", reason: changed ? "changed" : "damaged" }
  }
}
