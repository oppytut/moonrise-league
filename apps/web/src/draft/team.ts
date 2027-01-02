import { type Catalog, createRun, legal, type PlayerOption, ROLES, type RunState, type Slot } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"

export const SLOTS: readonly Slot[] = [...ROLES, "SUB"]

export const starterIds = (slots: RunState["slots"]): readonly string[] =>
  ROLES.flatMap((role) => {
    const playerId = slots[role]
    return playerId === null ? [] : [playerId]
  })

/** The strength label of every player while ratings are hidden, as Practice shows it: a catalog may give none. */
export function strengthLabels(
  config: RunState["config"],
  catalog: Catalog,
): ReadonlyMap<string, PlayerOption["label"]> {
  const practice = createRun({ ...config, mode: "practice" }, catalog)
  return new Map(legal(practice, catalog).options.map(({ playerId, label }) => [playerId, label]))
}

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
