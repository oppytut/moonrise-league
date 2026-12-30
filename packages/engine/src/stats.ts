import { foldStats, mvpScore } from "./story.ts"
import { ME } from "./strength.ts"
import { type PlayerStat, ROLES, type Role, type RunState } from "./types.ts"

export function seasonStats(state: RunState): readonly PlayerStat[] {
  const rows = new Map<string, { -readonly [K in keyof PlayerStat]: PlayerStat[K] } & { roles: Role[] }>()
  for (const { teamIds, lineups, games } of state.series) {
    for (const { events, winner, mvp } of games) {
      const stats = foldStats(events)
      for (const side of [0, 1] as const) {
        for (const role of ROLES) {
          const [teamId, playerId] = [teamIds[side], lineups[side][role]]
          const key = `${teamId}/${playerId}`
          const zero = { games: 0, kills: 0, deaths: 0, assists: 0, mvps: 0 }
          const row = rows.get(key) ?? { teamId, playerId, role, ...zero, roles: [] }
          row.roles.push(role)
          row.games++
          row.kills += stats[side][role].kills
          row.deaths += stats[side][role].deaths
          row.assists += stats[side][role].assists
          if (side === winner && role === mvp) row.mvps++
          rows.set(key, row)
        }
      }
    }
  }
  return [...rows.values()].map(({ roles, ...stat }) => ({ ...stat, role: mostPlayed(roles) }))
}

function mostPlayed(roles: readonly Role[]): Role {
  const count = (role: Role): number => roles.filter((entry) => entry === role).length
  return ROLES.reduce((best, role) => (count(role) > count(best) ? role : best))
}

/** Most game MVPs first, then the better MVP score, then the ids, so the order never depends on the input. */
export function compareMvps(a: PlayerStat, b: PlayerStat): number {
  if (a.mvps !== b.mvps) return b.mvps - a.mvps
  const score = mvpScore(b) - mvpScore(a)
  if (score !== 0) return score
  const [first, second] = a.playerId === b.playerId ? [a.teamId, b.teamId] : [a.playerId, b.playerId]
  return first < second ? -1 : first > second ? 1 : 0
}

export function seasonMvp(state: RunState): PlayerStat | null {
  const [best] = seasonStats(state)
    .filter((stat) => stat.teamId === ME)
    .sort(compareMvps)
  return best ?? null
}
