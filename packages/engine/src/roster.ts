import { EngineError } from "./errors.ts"
import { stream } from "./random.ts"
import { price } from "./strength.ts"
import { type Catalog, HARD_BUDGET, type PlayerEntry, type RunState, type TeamSeason } from "./types.ts"

const MAX_SKIPS = 200

export interface WheelStop {
  readonly teamId: string
  readonly next: number
}

export function findTeam(catalog: Catalog, teamId: string): TeamSeason {
  const team = catalog.teams.find((entry) => entry.id === teamId)
  if (team === undefined) throw new RangeError(`unknown team ${teamId}`)
  return team
}

export function findPlayer(catalog: Catalog, playerId: string): PlayerEntry {
  for (const team of catalog.teams) {
    const player = team.players.find((entry) => entry.id === playerId)
    if (player !== undefined) return player
  }
  throw new RangeError(`unknown player ${playerId}`)
}

export function leagueTeams(catalog: Catalog): readonly TeamSeason[] {
  return catalog.seasons.flatMap((season) => season.teamIds.map((teamId) => findTeam(catalog, teamId)))
}

export function budgetLeft(slots: RunState["slots"], catalog: Catalog): number {
  const picked = Object.values(slots).filter((playerId) => playerId !== null)
  return picked.reduce((left, playerId) => left - price(findPlayer(catalog, playerId).rating), HARD_BUDGET)
}

export function turnWheel(
  draftSeed: string,
  topic: "wheel" | "coach" | "mid",
  n: number,
  teams: readonly TeamSeason[],
  allowed: (team: TeamSeason) => boolean,
): WheelStop {
  const draw = (from: readonly TeamSeason[], at: number): TeamSeason => {
    const team = from[stream(draftSeed, topic, at).int(from.length)]
    if (team === undefined) throw new RangeError("wheel draw outside the list")
    return team
  }
  const open = teams.filter(allowed)
  if (open.length === 0) throw new EngineError("NO_LEGAL_ROSTER", "no team has a legal pick")
  for (let at = n; at < n + MAX_SKIPS; at++) {
    const team = draw(teams, at)
    if (open.includes(team)) return { teamId: team.id, next: at + 1 }
  }
  return { teamId: draw(open, n + MAX_SKIPS).id, next: n + MAX_SKIPS + 1 }
}
