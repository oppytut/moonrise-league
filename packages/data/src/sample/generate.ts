import { stream } from "@moonrise/engine"
import type { CatalogFile } from "../schema.ts"
import { type Club, INVITED_CLUBS, LEAGUE_CLUBS } from "./clubs.ts"
import { buildSquads, type Member } from "./squads.ts"

type TeamFile = CatalogFile["teams"][number]

const SAMPLE_SEED = "moonrise-sample-3"
const LEAGUE = { id: "liga-notmoon", name: "Liga Notmoon" }
const STRENGTH = [88, 86.5, 85.5, 84, 83, 82, 80.5, 79, 77.5]
const INVITED_STRENGTH = [88, 87, 86, 85, 84, 83]
const FAVOURITE_BONUS = 2
const RESERVE_DROP = 4
const SEASONS = [
  { id: "s1", number: 1, year: 2025, teams: 8 },
  { id: "s2", number: 2, year: 2025, teams: 8 },
  { id: "s3", number: 3, year: 2026, teams: 9 },
  { id: "s4", number: 4, year: 2026, teams: 9 },
]
const INVITED_PER_SEASON = 6

interface Entry {
  readonly seed: string
  readonly seasonId: string
  readonly club: Club
  /** How many seasons the club has played before this one. */
  readonly term: number
  readonly squad: readonly Member[]
  readonly strength: number
  readonly bonus: number
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-")
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

function makeTeam({ seed, seasonId, club, term, squad, strength, bonus }: Entry): TeamFile {
  const id = `${seasonId}-${slug(club.name)}`
  const prefix = `${seasonId}-${club.short.toLowerCase()}`
  const rng = stream(seed, "rating", id)
  const coach = club.coaches[term]
  if (!coach) throw new Error(`${club.name} has no coach for its season ${term + 1}`)
  return {
    id,
    orgId: slug(club.name),
    seasonId,
    name: club.name,
    short: club.short,
    region: club.region,
    record: null,
    players: squad.map(({ person, starter }) => ({
      id: `${prefix}-${slug(person.name)}`,
      personId: slug(person.name),
      name: person.name,
      teamId: id,
      role: person.role,
      alt: [...person.alt],
      rating: clamp(Math.round(strength - (starter ? 0 : RESERVE_DROP) + rng.int(9) - 4) + bonus, 66, 95),
      starter,
    })),
    coach: { id: `${prefix}-coach`, personId: slug(coach.name), name: coach.name, teamId: id, skill: coach.skill },
  }
}

function withRecords(teams: readonly TeamFile[], seed: string, seasonId: string): TeamFile[] {
  const rng = stream(seed, "record", seasonId)
  const power = teams.map(({ players }) =>
    players.reduce((sum, player) => sum + (player.starter ? player.rating : 0), 0),
  )
  const wins = teams.map(() => 0)
  power.forEach((home, i) => {
    power.forEach((away, j) => {
      if (i === j) return
      const winner = rng.int(1000) < clamp(500 + 10 * (home - away), 120, 880) ? i : j
      wins[winner] = (wins[winner] ?? 0) + 1
    })
  })
  const played = 2 * (teams.length - 1)
  return teams.map((team, i) => ({ ...team, record: { w: wins[i] ?? 0, l: played - (wins[i] ?? 0) } }))
}

export function makeSample(seed: string = SAMPLE_SEED): CatalogFile {
  const league = SEASONS.map(({ teams }) => LEAGUE_CLUBS.slice(0, teams))
  const invited = SEASONS.map((_, season) =>
    INVITED_CLUBS.filter((_, i) => Math.floor(i / (INVITED_CLUBS.length - INVITED_PER_SEASON)) !== season),
  )
  const leagueSquads = buildSquads({ seed, name: "league", seasons: league, maxReserves: 3 })
  const invitedSquads = buildSquads({ seed, name: "invited", seasons: invited, maxReserves: 1 })

  const makeTeams = (playing: readonly (readonly Club[])[], squads: typeof leagueSquads, season: number) => {
    const seasonId = SEASONS[season]?.id ?? ""
    const clubs = playing[season] ?? []
    const isLeague = playing === league
    const ranks = stream(seed, isLeague ? "ranks" : "invited-ranks", seasonId).shuffle(clubs.map((_, rank) => rank))
    return clubs.map((club, i) => {
      const rank = ranks[i] ?? 0
      const step = isLeague ? STRENGTH[Math.round((rank * 8) / (clubs.length - 1))] : INVITED_STRENGTH[rank]
      return makeTeam({
        seed,
        seasonId,
        club,
        term: playing.slice(0, season).filter((earlier) => earlier.includes(club)).length,
        squad: squads[season]?.get(club) ?? [],
        strength: step ?? 0,
        bonus: isLeague && rank === 0 ? FAVOURITE_BONUS : 0,
      })
    })
  }

  const seasons = SEASONS.map((season, i) => ({
    ...season,
    league: withRecords(makeTeams(league, leagueSquads, i), seed, season.id),
    invited: makeTeams(invited, invitedSquads, i),
  }))
  return {
    schema: 1,
    version: "sample-1",
    kind: "sample",
    license: "CC0-1.0",
    attribution: "Semua pemain, pelatih, dan tim di data contoh ini adalah rekaan.",
    leagues: [LEAGUE],
    seasons: seasons.map(({ id, number, year, league: teams, invited: guests }) => ({
      id,
      leagueId: LEAGUE.id,
      number,
      year,
      teamIds: teams.map((team) => team.id),
      event: { name: "Kejuaraan Purnama", format: "de8", inviteeIds: guests.map((team) => team.id) },
    })),
    teams: seasons.flatMap(({ league: teams, invited: guests }) => [...teams, ...guests]),
  }
}

const INLINE_WIDTH = 200

function inline(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(inline).join(", ")}]`
  if (typeof value !== "object" || value === null) return JSON.stringify(value)
  const members = Object.entries(value).map(([key, member]) => `${JSON.stringify(key)}: ${inline(member)}`)
  return `{ ${members.join(", ")} }`
}

function format(value: unknown, indent: string): string {
  const line = inline(value)
  if (typeof value !== "object" || value === null || indent.length + line.length <= INLINE_WIDTH) return line
  const inner = `${indent}  `
  const [open, close, parts] = Array.isArray(value)
    ? ["[", "]", value.map((item: unknown) => format(item, inner))]
    : ["{", "}", Object.entries(value).map(([key, member]) => `${JSON.stringify(key)}: ${format(member, inner)}`)]
  return `${open}\n${parts.map((part) => inner + part).join(",\n")}\n${indent}${close}`
}

/** Pretty JSON that keeps short entries, such as one player, on a single line. */
export const formatCatalog = (catalog: CatalogFile): string => `${format(catalog, "")}\n`
