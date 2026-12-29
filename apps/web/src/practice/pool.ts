import {
  type Catalog,
  type CoachEntry,
  leagueTeams,
  type PlayerEntry,
  type PlayerOption,
  type Role,
  type SeasonEntry,
  type Slot,
  type TeamSeason,
} from "@moonrise/engine"

export interface Origin {
  readonly team: TeamSeason
  readonly season: SeasonEntry
  readonly seasonName: string
  readonly haystack: string
}

export interface PlayerCard extends Origin {
  readonly player: PlayerEntry
}

export interface CoachCard extends Origin {
  readonly coach: CoachEntry
}

export interface Pool {
  /** Newest first, only seasons that have league teams. */
  readonly seasons: readonly { readonly id: string; readonly name: string }[]
  readonly players: readonly PlayerCard[]
  readonly coaches: readonly CoachCard[]
}

export interface Filter {
  readonly query: string
  /** null means every season. */
  readonly seasonId: string | null
}

export interface PlayerFilter extends Filter {
  /** null means every role. */
  readonly role: Role | null
}

export type SeasonNamer = (number: number, leagueName: string | null) => string

/** Lower case without accents, so "Á" finds "a". */
export const fold = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

const haystackOf = (parts: readonly string[]): string => fold(parts.join(" "))

/** Every word of the query must appear. A number must be a whole word, so season 1 never finds season 10. */
export function matches(haystack: string, query: string): boolean {
  const words = haystack.split(" ")
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => (/^\d+$/.test(term) ? words.includes(term) : haystack.includes(term)))
}

export function buildPool(catalog: Catalog, seasonName: SeasonNamer): Pool {
  const byId = new Map(leagueTeams(catalog).map((team) => [team.id, team]))
  const entries = [...catalog.seasons]
    .sort((a, b) => b.number - a.number)
    .flatMap((season) => {
      const league = catalog.leagues.find(({ id }) => id === season.leagueId)?.name ?? ""
      const name = seasonName(season.number, catalog.leagues.length > 1 ? league : null)
      return season.teamIds.flatMap((teamId) => {
        const team = byId.get(teamId)
        return team ? [{ team, season, seasonName: name, words: [team.name, team.short, league, name] }] : []
      })
    })
  const origin = ({ team, season, seasonName, words }: (typeof entries)[number], person: string): Origin => ({
    team,
    season,
    seasonName,
    haystack: haystackOf([person, ...words, `musim ${season.number}`]),
  })
  return {
    seasons: [
      ...new Map(entries.map(({ season, seasonName }) => [season.id, { id: season.id, name: seasonName }])).values(),
    ],
    players: entries.flatMap((entry) =>
      entry.team.players.map((player) => ({ player, ...origin(entry, player.name) })),
    ),
    coaches: entries.map((entry) => ({ coach: entry.team.coach, ...origin(entry, entry.team.coach.name) })),
  }
}

export function searchCards<Card extends Origin>(cards: readonly Card[], { query, seasonId }: Filter): readonly Card[] {
  return cards.filter((card) => (seasonId === null || card.season.id === seasonId) && matches(card.haystack, query))
}

/** A role filter keeps the players who own the role or can cover it. */
export function searchPlayers(cards: readonly PlayerCard[], { role, ...filter }: PlayerFilter): readonly PlayerCard[] {
  const found = searchCards(cards, filter)
  return role === null ? found : found.filter(({ player }) => player.role === role || player.alt.includes(role))
}

export const presetRole = (slot: Slot): Role | null => (slot === "SUB" ? null : slot)

export type Availability =
  | { readonly free: true; readonly penalty: 0 | -1 | -10 }
  /** The person is on the team in another slot, or the option cannot be used at all (null). */
  | { readonly free: false; readonly takenBy: Slot | null }

/** Reads what `legal()` allows: an option may go only into the slots it lists. */
export function availability(option: PlayerOption | undefined, slot: Slot): Availability {
  const target = option?.slots.find((entry) => entry.slot === slot)
  return target ? { free: true, penalty: target.penalty } : { free: false, takenBy: option?.slots[0]?.slot ?? null }
}
