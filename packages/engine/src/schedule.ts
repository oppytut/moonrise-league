import { EngineError } from "./errors.ts"
import type { ScheduledSeries } from "./formats.ts"
import { stream } from "./random.ts"
import { ME } from "./strength.ts"

type Pair = readonly [string, string]

export interface ScheduledWeek {
  readonly stageId: string
  readonly series: readonly ScheduledSeries[]
}

function circleRounds(teams: readonly string[]): Pair[][] {
  const [fixed = null, ...others] = teams.length % 2 === 0 ? teams : [...teams, null]
  return others.map((_, round) => {
    const turned = [...others.slice(others.length - round), ...others.slice(0, others.length - round)]
    const ring = [fixed, ...turned]
    const pairs: Pair[] = []
    for (let k = 0; k < ring.length / 2; k++) {
      const home = ring[k] ?? null
      const away = ring[ring.length - 1 - k] ?? null
      if (home !== null && away !== null) pairs.push([home, away])
    }
    return pairs
  })
}

/** `teamIds` are the league teams of the season; the player's team takes the place of `replacedTeamId`. */
export function buildSchedule(
  teamIds: readonly string[],
  replacedTeamId: string,
  seasonSeed: string,
): readonly ScheduledWeek[] {
  if ((teamIds.length !== 8 && teamIds.length !== 9) || !teamIds.includes(replacedTeamId))
    throw new EngineError("BAD_CONFIG", "a season needs 8 or 9 teams, the replaced one included")
  const ordered = [...teamIds].sort().map((id) => (id === replacedTeamId ? ME : id))
  const firstHalf = circleRounds(stream(seasonSeed, "schedule").shuffle(ordered))
  const rounds = [...firstHalf, ...firstHalf.map((pairs) => pairs.map(([home, away]): Pair => [away, home]))]
  return Array.from({ length: rounds.length / 2 }, (_, week) => {
    const stageId = `w${week + 1}`
    const pairs = [...(rounds[2 * week] ?? []), ...(rounds[2 * week + 1] ?? [])]
    const series = pairs.map((ids, index) => ({
      id: `${stageId}-${index}`,
      stageId,
      index,
      teamIds: ids,
      bestOf: 3 as const,
    }))
    return { stageId, series }
  })
}
