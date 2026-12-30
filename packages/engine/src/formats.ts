import { EngineError } from "./errors.ts"
import type { Place, SeriesResult } from "./types.ts"

export type SeriesOutcome = Pick<SeriesResult, "id" | "teamIds" | "bestOf" | "winner">

export interface ScheduledSeries extends Pick<SeriesResult, "id" | "stageId" | "teamIds" | "bestOf"> {
  readonly index: number
}

export interface FormatProgress {
  readonly next: readonly ScheduledSeries[]
  readonly places: Readonly<Record<string, Place>>
}

type SeriesId = `${string}-${number}`
type Entrant = `#${number}` | `W ${SeriesId}` | `L ${SeriesId}`

interface BracketSeries {
  readonly stageId: string
  readonly index: number
  readonly sides: readonly [Entrant, Entrant]
  readonly bestOf: 5 | 7
  readonly winnerPlace?: Place
  readonly loserPlace?: Place
}

export const PLAYOFF_TEAMS = 6
const EVENT_TEAMS = 8

const PLAYOFFS: readonly BracketSeries[] = [
  { stageId: "p1", index: 0, sides: ["#3", "#6"], bestOf: 5, loserPlace: [5, 6] },
  { stageId: "p1", index: 1, sides: ["#4", "#5"], bestOf: 5, loserPlace: [5, 6] },
  { stageId: "p2", index: 0, sides: ["#1", "W p1-1"], bestOf: 5 },
  { stageId: "p2", index: 1, sides: ["#2", "W p1-0"], bestOf: 5 },
  { stageId: "p3", index: 0, sides: ["W p2-0", "W p2-1"], bestOf: 5 },
  { stageId: "p3", index: 1, sides: ["L p2-0", "L p2-1"], bestOf: 5, loserPlace: [4, 4] },
  { stageId: "p4", index: 0, sides: ["L p3-0", "W p3-1"], bestOf: 7, loserPlace: [3, 3] },
  { stageId: "p5", index: 0, sides: ["W p3-0", "W p4-0"], bestOf: 7, winnerPlace: [1, 1], loserPlace: [2, 2] },
]

const EVENT: readonly BracketSeries[] = [
  { stageId: "e1", index: 0, sides: ["#1", "#3"], bestOf: 5 },
  { stageId: "e1", index: 1, sides: ["#4", "#5"], bestOf: 5 },
  { stageId: "e1", index: 2, sides: ["#2", "#6"], bestOf: 5 },
  { stageId: "e1", index: 3, sides: ["#7", "#8"], bestOf: 5 },
  { stageId: "e2", index: 0, sides: ["W e1-0", "W e1-1"], bestOf: 5 },
  { stageId: "e2", index: 1, sides: ["W e1-2", "W e1-3"], bestOf: 5 },
  { stageId: "e2", index: 2, sides: ["L e1-0", "L e1-1"], bestOf: 5, loserPlace: [7, 8] },
  { stageId: "e2", index: 3, sides: ["L e1-2", "L e1-3"], bestOf: 5, loserPlace: [7, 8] },
  { stageId: "e3", index: 0, sides: ["W e2-2", "L e2-1"], bestOf: 5, loserPlace: [5, 6] },
  { stageId: "e3", index: 1, sides: ["W e2-3", "L e2-0"], bestOf: 5, loserPlace: [5, 6] },
  { stageId: "e4", index: 0, sides: ["W e2-0", "W e2-1"], bestOf: 5 },
  { stageId: "e4", index: 1, sides: ["W e3-0", "W e3-1"], bestOf: 5, loserPlace: [4, 4] },
  { stageId: "e5", index: 0, sides: ["L e4-0", "W e4-1"], bestOf: 5, loserPlace: [3, 3] },
  { stageId: "e6", index: 0, sides: ["W e4-0", "W e5-0"], bestOf: 7, winnerPlace: [1, 1], loserPlace: [2, 2] },
]

/** `ranking` is the final league table, best team first; teams below #6 keep their rank as their place. */
export function leaguePlayoffs(ranking: readonly string[], results: readonly SeriesOutcome[]): FormatProgress {
  if (ranking.length < PLAYOFF_TEAMS) throw new EngineError("BAD_CONFIG", "the playoffs need at least 6 ranked teams")
  const { next, places } = advance(PLAYOFFS, ranking, results)
  const unqualified = ranking.slice(PLAYOFF_TEAMS).map((teamId, i): [string, Place] => {
    const rank = PLAYOFF_TEAMS + 1 + i
    return [teamId, [rank, rank]]
  })
  return { next, places: { ...places, ...Object.fromEntries(unqualified) } }
}

/** `seeds` is the league champion, the runner-up, then the six invitees I1 to I6 in their shuffled order. */
export function doubleElimination8(seeds: readonly string[], results: readonly SeriesOutcome[]): FormatProgress {
  if (seeds.length !== EVENT_TEAMS) throw new EngineError("BAD_CONFIG", "the event needs exactly 8 teams")
  return advance(EVENT, seeds, results)
}

function advance(
  bracket: readonly BracketSeries[],
  seeds: readonly string[],
  results: readonly SeriesOutcome[],
): FormatProgress {
  if (new Set(seeds).size !== seeds.length) throw new EngineError("BAD_CONFIG", "a team is seeded twice")
  const unused = new Map<string, SeriesOutcome>()
  for (const result of results) {
    if (unused.has(result.id)) throw new EngineError("ILLEGAL_ACTION", `series ${result.id} has two results`)
    unused.set(result.id, result)
  }

  const entrants = new Map<Entrant, string>(seeds.map((teamId, i) => [`#${i + 1}`, teamId]))
  const next: ScheduledSeries[] = []
  const places: Record<string, Place> = {}
  for (const entry of bracket) {
    if (next[0] !== undefined && next[0].stageId !== entry.stageId) break
    const id: SeriesId = `${entry.stageId}-${entry.index}`
    const [first, second] = entry.sides
    const series: ScheduledSeries = {
      id,
      stageId: entry.stageId,
      index: entry.index,
      teamIds: [entrant(first, entrants), entrant(second, entrants)],
      bestOf: entry.bestOf,
    }
    const result = unused.get(id)
    if (result === undefined) {
      next.push(series)
      continue
    }
    if (!isResultOf(result, series)) break
    unused.delete(id)
    const winner = series.teamIds[result.winner]
    const loser = series.teamIds[result.winner === 0 ? 1 : 0]
    entrants.set(`W ${id}`, winner)
    entrants.set(`L ${id}`, loser)
    if (entry.winnerPlace !== undefined) places[winner] = entry.winnerPlace
    if (entry.loserPlace !== undefined) places[loser] = entry.loserPlace
  }

  if (unused.size > 0)
    throw new EngineError("ILLEGAL_ACTION", `not scheduled as reported: ${[...unused.keys()].join(", ")}`)
  return { next, places }
}

function entrant(source: Entrant, entrants: ReadonlyMap<Entrant, string>): string {
  const teamId = entrants.get(source)
  if (teamId === undefined) throw new RangeError(`the bracket names ${source} before it is known`)
  return teamId
}

function isResultOf(result: SeriesOutcome, series: ScheduledSeries): boolean {
  return (
    result.bestOf === series.bestOf &&
    result.teamIds[0] === series.teamIds[0] &&
    result.teamIds[1] === series.teamIds[1]
  )
}
