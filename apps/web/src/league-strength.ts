import { type Catalog, ROLES, type Role, teamOvr10 } from "@moonrise/engine"

export type SeasonStrength = "lighter" | "typical" | "heavier"

/**
 * Difference from the mean of all seasons, in OVR tenths (3 = 0,3 OVR), where a season's front run starts to
 * count as lighter or heavier. A rough guide for the race for the title, not a promise for one team.
 */
const STEP10 = 3
const FRONT_TEAMS = 4

function startersOf(catalog: Catalog, teamId: string): Record<Role, string> {
  const team = catalog.teams.find((entry) => entry.id === teamId)
  if (!team) throw new RangeError(`unknown team ${teamId}`)
  const starters = {} as Record<Role, string>
  for (const role of ROLES) {
    const player = team.players.find((entry) => entry.starter && entry.role === role)
    if (!player) throw new RangeError(`no ${role} starter in ${teamId}`)
    starters[role] = player.id
  }
  return starters
}

/** OVR10 of a league team on its own: base ratings plus its 1,0 cohesion. */
function leagueOvr10(catalog: Catalog, teamId: string): number {
  return teamOvr10({ teamId, starters: startersOf(catalog, teamId), coachId: null }, null, catalog)
}

/**
 * Labels every league season relative to the others in `catalog` by the mean OVR of its strongest four teams
 * (or all of them when a season has fewer), so editing the data never leaves a stale label behind.
 */
export function seasonStrengths(catalog: Catalog): Readonly<Record<string, SeasonStrength>> {
  const fronts = catalog.seasons.flatMap((season) => {
    if (season.teamIds.length === 0) return []
    const ovr = season.teamIds.map((id) => leagueOvr10(catalog, id)).sort((a, b) => b - a)
    const top = ovr.slice(0, FRONT_TEAMS)
    return [{ id: season.id, front10: top.reduce((sum, value) => sum + value, 0) / top.length }]
  })
  if (fronts.length === 0) return {}
  const mean10 = fronts.reduce((sum, entry) => sum + entry.front10, 0) / fronts.length
  const labels: Record<string, SeasonStrength> = {}
  for (const { id, front10 } of fronts) {
    const diff = front10 - mean10
    labels[id] = diff < -STEP10 ? "lighter" : diff > STEP10 ? "heavier" : "typical"
  }
  return labels
}
