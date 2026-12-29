import { stream } from "./random.ts"
import type { GameResult, SeriesResult, Standing } from "./types.ts"

export interface TableResult extends Pick<SeriesResult, "teamIds" | "winner"> {
  readonly games: readonly Pick<GameResult, "winner">[]
}

interface Tally {
  readonly won: number
  readonly lost: number
  readonly gameDiff: number
}

interface Step {
  readonly by: Standing["decidedBy"]
  readonly score: (teamId: string, tied: readonly string[]) => number
}

interface Ranked {
  readonly teamId: string
  readonly by: Standing["decidedBy"] | null
}

function tally(results: readonly TableResult[], teamId: string, opponents: readonly string[]): Tally {
  let won = 0
  let lost = 0
  let gameDiff = 0
  for (const { teamIds, winner, games } of results) {
    const side = teamIds.indexOf(teamId)
    const opponent = teamIds[side === 0 ? 1 : 0]
    if (side < 0 || !opponents.includes(opponent)) continue
    if (winner === side) won++
    else lost++
    for (const game of games) gameDiff += game.winner === side ? 1 : -1
  }
  return { won, lost, gameDiff }
}

function rank(tied: readonly string[], steps: readonly Step[]): readonly Ranked[] {
  const [step, ...later] = steps
  if (tied.length === 1 || step === undefined)
    return [...tied].sort().map((teamId, i) => ({ teamId, by: i === 0 ? null : "draw" }))
  const scores = new Map(tied.map((teamId) => [teamId, step.score(teamId, tied)]))
  const levels = [...new Set(scores.values())].sort((a, b) => b - a)
  return levels.flatMap((level, i) => {
    const group = rank(
      tied.filter((teamId) => scores.get(teamId) === level),
      later,
    )
    return i === 0 ? group : group.map((entry) => (entry.by === null ? { ...entry, by: step.by } : entry))
  })
}

/** `results` are regular season series only; `teamIds` name the player's team "me". */
export function rankTeams(
  results: readonly TableResult[],
  teamIds: readonly string[],
  seasonSeed: string,
): readonly Standing[] {
  const overall = new Map(teamIds.map((teamId) => [teamId, tally(results, teamId, teamIds)]))
  const total = (teamId: string): Tally => overall.get(teamId) ?? { won: 0, lost: 0, gameDiff: 0 }
  const ranked = rank(teamIds, [
    { by: "wins", score: (teamId) => total(teamId).won },
    { by: "games", score: (teamId) => total(teamId).gameDiff },
    { by: "headToHead", score: (teamId, tied) => tally(results, teamId, tied).won },
    { by: "headToHeadGames", score: (teamId, tied) => tally(results, teamId, tied).gameDiff },
    { by: "draw", score: (teamId) => -stream(seasonSeed, "tie", teamId).next() },
  ])
  return ranked.map(({ teamId, by }) => ({ teamId, ...total(teamId), decidedBy: by ?? ranked[1]?.by ?? "wins" }))
}
