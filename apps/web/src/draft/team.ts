import { type Catalog, ROLES, type RunState, type Slot } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"

export const SLOTS: readonly Slot[] = [...ROLES, "SUB"]

export const starterIds = (slots: RunState["slots"]): readonly string[] =>
  ROLES.flatMap((role) => {
    const playerId = slots[role]
    return playerId === null ? [] : [playerId]
  })

export function seasonNumber(catalog: Catalog, seasonId: string): number {
  const season = catalog.seasons.find(({ id }) => id === seasonId)
  if (!season) throw new RangeError(`unknown season ${seasonId}`)
  return season.number
}

export function seasonName(catalog: Catalog, seasonId: string): string {
  const season = catalog.seasons.find(({ id }) => id === seasonId)
  const league = catalog.leagues.find(({ id }) => id === season?.leagueId)
  return `${league?.name ?? ""} ${draft.season(seasonNumber(catalog, seasonId))}`.trim()
}
