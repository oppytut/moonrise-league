import { type Catalog, ROLES, type SeasonEntry, type TeamSeason } from "@moonrise/engine"

export interface RuleBreak {
  readonly path: readonly (string | number)[]
  readonly message: string
}

const CHEAP_RATING = 78
const CHEAP_PEOPLE = 6
const MAX_RESERVES = 5

export function findRuleBreaks(catalog: Catalog): RuleBreak[] {
  const teamsById = new Map(catalog.teams.map((team) => [team.id, team]))
  return [
    ...repeatedIds(catalog),
    ...missingReferences(catalog),
    ...catalog.seasons.flatMap((season, i) => listingBreaks(season, i, teamsById)),
    ...catalog.teams.flatMap(teamBreaks),
    ...cheapPeopleBreaks(catalog, teamsById),
  ]
}

function repeatedIds({ leagues, seasons, teams }: Catalog): RuleBreak[] {
  const kinds: readonly (readonly { id: string; path: RuleBreak["path"] }[])[] = [
    leagues.map(({ id }, i) => ({ id, path: ["leagues", i, "id"] })),
    seasons.map(({ id }, i) => ({ id, path: ["seasons", i, "id"] })),
    teams.map(({ id }, i) => ({ id, path: ["teams", i, "id"] })),
    teams.flatMap((team, i) => team.players.map(({ id }, j) => ({ id, path: ["teams", i, "players", j, "id"] }))),
    teams.map(({ coach }, i) => ({ id: coach.id, path: ["teams", i, "coach", "id"] })),
  ]
  return kinds.flatMap((entries) => {
    const seen = new Set<string>()
    return entries.flatMap(({ id, path }) => {
      if (seen.has(id)) return [{ path, message: `ids must be unique, but "${id}" is used before` }]
      seen.add(id)
      return []
    })
  })
}

function missingReferences({ leagues, seasons, teams }: Catalog): RuleBreak[] {
  const leagueIds = new Set(leagues.map((league) => league.id))
  const seasonIds = new Set(seasons.map((season) => season.id))
  return [
    ...seasons.flatMap(({ leagueId }, i) =>
      leagueIds.has(leagueId)
        ? []
        : [{ path: ["seasons", i, "leagueId"], message: `league "${leagueId}" does not exist` }],
    ),
    ...teams.flatMap(({ seasonId }, i) =>
      seasonIds.has(seasonId)
        ? []
        : [{ path: ["teams", i, "seasonId"], message: `season "${seasonId}" does not exist` }],
    ),
  ]
}

function listingBreaks(season: SeasonEntry, index: number, teamsById: ReadonlyMap<string, TeamSeason>): RuleBreak[] {
  const check = (ids: readonly string[], list: RuleBreak["path"], barred: ReadonlySet<string>) =>
    ids.flatMap((id, k) => {
      const team = teamsById.get(id)
      const at = (message: string) => [{ path: ["seasons", index, ...list, k], message }]
      if (!team) return at(`team "${id}" does not exist`)
      if (team.seasonId !== season.id) return at(`team "${id}" belongs to season "${team.seasonId}"`)
      if (ids.indexOf(id) !== k) return at(`team "${id}" may be listed only once`)
      if (barred.has(id)) return at(`invitee "${id}" is a league team of this season`)
      return []
    })
  return [
    ...check(season.teamIds, ["teamIds"], new Set()),
    ...check(season.event.inviteeIds, ["event", "inviteeIds"], new Set(season.teamIds)),
  ]
}

function teamBreaks(team: TeamSeason, index: number): RuleBreak[] {
  const breaks: RuleBreak[] = []
  const report = (path: RuleBreak["path"], message: string) => breaks.push({ path: ["teams", index, ...path], message })
  const starters = team.players.filter((player) => player.starter)
  const reserves = team.players.length - starters.length

  if (starters.length !== ROLES.length || new Set(starters.map((player) => player.role)).size !== ROLES.length)
    report(["players"], `a team needs exactly 5 starters, one for each of ${ROLES.join(", ")}`)
  if (reserves < 1 || reserves > MAX_RESERVES)
    report(["players"], `a team needs 1 to ${MAX_RESERVES} reserves, found ${reserves}`)

  const people = new Set<string>()
  const members = [
    ...team.players.map((member, j) => ({ member, at: ["players", j] })),
    { member: team.coach, at: ["coach"] },
  ]
  for (const { member, at } of members) {
    if (member.teamId !== team.id) report([...at, "teamId"], `teamId must be "${team.id}", the team that contains it`)
    if (people.has(member.personId))
      report([...at, "personId"], `person "${member.personId}" may appear only once per team`)
    people.add(member.personId)
  }
  for (const [j, player] of team.players.entries())
    for (const [k, role] of player.alt.entries())
      if (role === player.role) report(["players", j, "alt", k], `alt must not repeat the own role ${role}`)
  return breaks
}

function cheapPeopleBreaks({ seasons }: Catalog, teamsById: ReadonlyMap<string, TeamSeason>): RuleBreak[] {
  const players = seasons.flatMap((season) => season.teamIds.flatMap((id) => teamsById.get(id)?.players ?? []))
  const cheap = new Set(players.filter((player) => player.rating <= CHEAP_RATING).map((player) => player.personId))
  if (cheap.size >= CHEAP_PEOPLE) return []
  const message = `league teams need at least ${CHEAP_PEOPLE} different people rated ${CHEAP_RATING} or lower, found ${cheap.size}`
  return [{ path: ["teams"], message }]
}
