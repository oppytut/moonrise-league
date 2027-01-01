import { digest, ROLES, type Role, type SkillId } from "@moonrise/engine"
import type { CatalogFile } from "../schema.ts"
import { type CatalogProblem, validateCatalog } from "../validate.ts"

export const DEFAULT_REAL_ATTRIBUTION =
  "Nama tim, pemain, dan musim dari Liquipedia (https://liquipedia.net), dilisensikan CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Rating dan keahlian pelatih adalah angka game buatan kontributor, bukan penilaian Liquipedia. Data telah diubah formatnya menjadi JSON."

export interface SourceTeam {
  readonly template: string
  readonly name: string
  readonly short?: string
  readonly region: string
  readonly page?: string
}

export interface SourceMember {
  readonly team: string
  readonly name: string
  readonly page: string
  readonly kind: "player" | "coach"
  readonly lane?: string | null
  readonly lane2?: string | null
}

export interface RealSeasonSource {
  readonly league: string
  readonly season: {
    readonly number: number
    readonly year: number
    readonly teamTemplates: readonly string[]
  }
  readonly event: { readonly name: string; readonly inviteeTemplates: readonly string[] }
  readonly teams: readonly SourceTeam[]
  readonly roster: readonly SourceMember[]
  readonly starters: Readonly<Record<string, readonly string[]>>
  readonly ratings?: Readonly<Record<string, number>>
  readonly records?: Readonly<Record<string, { readonly w: number; readonly l: number }>>
  readonly coachSkills?: Readonly<Record<string, SkillId | null>>
  readonly sourceBaseUrl: string
  readonly seasonId?: string
  readonly leagueId?: string
  readonly version?: string
  readonly attribution?: string
}

export class CatalogBuildError extends Error {
  readonly problems: readonly CatalogProblem[]

  constructor(problems: readonly CatalogProblem[]) {
    super(problems.map(({ path, message }) => (path ? `${path}: ${message}` : message)).join("\n"))
    this.name = "CatalogBuildError"
    this.problems = problems
  }
}

const LANES: Readonly<Record<string, Role>> = {
  exp: "EXP",
  "exp lane": "EXP",
  "exp laner": "EXP",
  experience: "EXP",
  xp: "EXP",
  jgl: "JGL",
  jungle: "JGL",
  "jungle lane": "JGL",
  jungler: "JGL",
  mid: "MID",
  "mid lane": "MID",
  "mid laner": "MID",
  middle: "MID",
  gold: "GOLD",
  "gold lane": "GOLD",
  "gold laner": "GOLD",
  roam: "ROAM",
  roamer: "ROAM",
  "roam lane": "ROAM",
  "roam laner": "ROAM",
  support: "ROAM",
}

const laneKey = (text: string) => text.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ")

export function roleOfLane(lane: string): Role | null {
  return LANES[laneKey(lane)] ?? null
}

function slugOf(text: string): string {
  const slug = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug === "me" ? "me-person" : slug
}

function joinId(parts: readonly string[]): string {
  const last = parts.at(-1) ?? ""
  const head = parts.slice(0, -1)
  const room = 40 - head.join("-").length - (head.length > 0 ? 1 : 0)
  const tail = last.slice(0, Math.max(0, room)).replace(/-+$/g, "")
  return [...head, tail].join("-")
}

function shortOf(team: SourceTeam): string {
  if (team.short !== undefined) return team.short
  const words = team.name.split(/\s+/).filter((word) => /[A-Za-z]/.test(word))
  const initials = words
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase()
  if (words.length >= 2 && words.length <= 4 && /^[A-Z]{2,4}$/.test(initials)) return initials
  const first = (words[0] ?? "").replace(/[^A-Za-z]/g, "").toUpperCase()
  if (first.length >= 2) return first.slice(0, 3)
  throw new Error(`team "${team.template}" needs an explicit short of 2 to 4 capital letters`)
}

export function defaultRating(page: string): number {
  return 60 + (Number.parseInt(digest(["real-rating", page]), 16) % 36)
}

function sourceUrlOf(base: string, page: string): string {
  return `${base.replace(/\/+$/, "")}/${encodeURI(page.replace(/^\/+/, ""))}`
}

export function buildRealCatalog(source: RealSeasonSource): CatalogFile {
  const problems: CatalogProblem[] = []
  const fail = (path: string, message: string) => problems.push({ path, line: null, message })

  const seasonId = source.seasonId ?? `s${source.season.number}`
  const leagueId = source.leagueId ?? slugOf(source.league)
  const teamsByTemplate = new Map<string, SourceTeam>()
  for (const team of source.teams) {
    if (teamsByTemplate.has(team.template)) fail("teams", `team template "${team.template}" is listed twice`)
    teamsByTemplate.set(team.template, team)
  }
  const leagueTemplates = source.season.teamTemplates
  const inviteeTemplates = source.event.inviteeTemplates
  for (const template of [...leagueTemplates, ...inviteeTemplates]) {
    if (!teamsByTemplate.has(template)) fail("teams", `unknown team template "${template}"`)
  }
  if (new Set(leagueTemplates).size !== leagueTemplates.length)
    fail("season.teamTemplates", "a team template may be listed only once")
  if (new Set(inviteeTemplates).size !== inviteeTemplates.length)
    fail("event.inviteeTemplates", "an invitee template may be listed only once")
  for (const template of inviteeTemplates) {
    if (leagueTemplates.includes(template))
      fail("event.inviteeTemplates", `invitee "${template}" is also a league team`)
  }

  const membersByTeam = new Map<string, SourceMember[]>()
  for (const member of source.roster) {
    if (!teamsByTemplate.has(member.team)) {
      fail("roster", `member "${member.name}" belongs to unknown team "${member.team}"`)
      continue
    }
    if (member.page.trim() === "" || slugOf(member.page) === "")
      fail("roster", `member "${member.name}" needs a page with letters or digits`)
    membersByTeam.set(member.team, [...(membersByTeam.get(member.team) ?? []), member])
  }

  const pageSlugs = new Map<string, string>()
  const personIdOf = (page: string, where: string): string => {
    const id = slugOf(page)
    const seen = pageSlugs.get(id)
    if (seen !== undefined && seen !== page)
      fail(where, `pages "${seen}" and "${page}" share the id "${id}"; use distinct pages`)
    else pageSlugs.set(id, page)
    return id
  }

  const teamIdByTemplate = new Map<string, string>()
  const seenTeamIds = new Map<string, string>()
  for (const team of source.teams) {
    const id = joinId([seasonId, slugOf(team.template)])
    const seen = seenTeamIds.get(id)
    if (seen !== undefined) fail("teams", `teams "${seen}" and "${team.template}" share the id "${id}"`)
    seenTeamIds.set(id, team.template)
    teamIdByTemplate.set(team.template, id)
  }

  const builtTeams = source.teams.flatMap((team) => {
    const teamId = teamIdByTemplate.get(team.template) ?? ""
    const members = membersByTeam.get(team.template) ?? []
    const coaches = members.filter((member) => member.kind === "coach")
    if (coaches.length !== 1) {
      fail("roster", `team "${team.template}" needs exactly one coach, found ${coaches.length}`)
      return []
    }
    const players = members.filter((member) => member.kind === "player")
    const chosen = source.starters[team.template]
    if (!chosen) {
      fail("starters", `team "${team.template}" has no starters list`)
      return []
    }
    const chosenSet = new Set(chosen)
    const roles = new Map<Role, string>()
    for (const name of chosen) {
      const player = players.find((member) => member.name === name)
      if (!player) {
        fail("starters", `starter "${name}" of team "${team.template}" is not a player of that team`)
        continue
      }
      if (player.lane == null) {
        fail("roster", `player "${player.name}" of team "${team.template}" has no lane`)
        continue
      }
      const role = roleOfLane(player.lane)
      if (!role) {
        fail("roster", `unknown lane "${player.lane}" for player "${player.name}" of team "${team.template}"`)
        continue
      }
      if (roles.has(role)) {
        fail("starters", `team "${team.template}" has two starters for ${role}`)
        continue
      }
      roles.set(role, name)
    }
    for (const role of ROLES) {
      if (!roles.has(role)) fail("starters", `team "${team.template}" has no starter for ${role}`)
    }

    const builtPlayers = players.flatMap((member) => {
      if (member.lane == null) {
        fail("roster", `player "${member.name}" of team "${team.template}" has no lane`)
        return []
      }
      const role = roleOfLane(member.lane)
      if (!role) {
        fail("roster", `unknown lane "${member.lane}" for player "${member.name}" of team "${team.template}"`)
        return []
      }
      const second = member.lane2 == null ? null : roleOfLane(member.lane2)
      if (member.lane2 != null && !second)
        fail("roster", `unknown second lane "${member.lane2}" for player "${member.name}" of team "${team.template}"`)
      const alt = second && second !== role ? [second] : []
      return [
        {
          id: joinId([teamId, slugOf(member.name)]),
          personId: personIdOf(member.page, "roster"),
          name: member.name,
          teamId,
          role,
          alt,
          rating: source.ratings?.[member.page] ?? defaultRating(member.page),
          starter: chosenSet.has(member.name),
        },
      ]
    })

    const coach = coaches[0]
    if (!coach) return []
    const builtCoach = {
      id: joinId([teamId, "coach"]),
      personId: personIdOf(coach.page, "roster"),
      name: coach.name,
      teamId,
      skill: source.coachSkills?.[coach.page] ?? null,
    }

    return [
      {
        id: teamId,
        orgId: slugOf(team.template),
        seasonId,
        name: team.name,
        short: shortOf(team),
        region: team.region,
        sourceUrl: sourceUrlOf(source.sourceBaseUrl, team.page ?? team.template),
        record: source.records?.[team.template] ?? null,
        players: builtPlayers,
        coach: builtCoach,
      },
    ]
  })

  const catalog = {
    schema: 1,
    version: source.version ?? `real-${seasonId}`,
    kind: "real",
    license: "CC-BY-SA-3.0",
    attribution: source.attribution ?? DEFAULT_REAL_ATTRIBUTION,
    leagues: [{ id: leagueId, name: source.league }],
    seasons: [
      {
        id: seasonId,
        leagueId,
        number: source.season.number,
        year: source.season.year,
        teamIds: leagueTemplates.map((template) => teamIdByTemplate.get(template) ?? ""),
        event: {
          name: source.event.name,
          format: "de8",
          inviteeIds: inviteeTemplates.map((template) => teamIdByTemplate.get(template) ?? ""),
        },
      },
    ],
    teams: builtTeams,
  }

  if (problems.length > 0) throw new CatalogBuildError(problems)
  const checked = validateCatalog(JSON.stringify(catalog))
  if (!checked.ok) throw new CatalogBuildError(checked.problems)
  return checked.catalog
}
