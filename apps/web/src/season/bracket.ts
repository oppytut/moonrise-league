import { ME, type SeriesResult } from "@moonrise/engine"
import { seriesScore } from "../broadcast/progress.ts"
import type { StageKind } from "./model.ts"

/** Where each series of a format is drawn. The pairings themselves always come from the engine. */
const LAYOUT: Readonly<Record<Exclude<StageKind, "week">, readonly (readonly string[])[]>> = {
  playoffs: [["p1-0", "p1-1"], ["p2-0", "p2-1"], ["p3-0", "p3-1"], ["p4-0"], ["p5-0"]],
  event: [
    ["e1-0", "e1-1", "e1-2", "e1-3"],
    ["e2-0", "e2-1", "e2-2", "e2-3"],
    ["e3-0", "e3-1"],
    ["e4-0", "e4-1"],
    ["e5-0"],
    ["e6-0"],
  ],
}

export interface BracketSide {
  /** Null while the engine has not decided who plays here. */
  readonly teamId: string | null
  readonly wins: number | null
  readonly isWinner: boolean
}

export interface BracketMatch {
  readonly id: string
  readonly status: "played" | "next" | "later"
  readonly isMine: boolean
  readonly sides: readonly [BracketSide, BracketSide]
}

export interface BracketRound {
  readonly stageId: string
  readonly matches: readonly BracketMatch[]
}

const UNKNOWN: BracketSide = { teamId: null, wins: null, isWinner: false }

/** `played` holds watched series only; of `next` the pairings are shown and nothing else. */
export function bracketRounds(
  kind: Exclude<StageKind, "week">,
  played: readonly SeriesResult[],
  next: readonly SeriesResult[],
): readonly BracketRound[] {
  const matchOf = (id: string): BracketMatch => {
    const done = played.find((series) => series.id === id)
    if (done) {
      const score = seriesScore(done, done.games.length)
      const side = (index: 0 | 1): BracketSide => ({
        teamId: done.teamIds[index],
        wins: score[index],
        isWinner: done.winner === index,
      })
      return { id, status: "played", isMine: done.teamIds.includes(ME), sides: [side(0), side(1)] }
    }
    const coming = next.find((series) => series.id === id)
    if (coming) {
      const side = (index: 0 | 1): BracketSide => ({ ...UNKNOWN, teamId: coming.teamIds[index] })
      return { id, status: "next", isMine: coming.teamIds.includes(ME), sides: [side(0), side(1)] }
    }
    return { id, status: "later", isMine: false, sides: [UNKNOWN, UNKNOWN] }
  }
  return LAYOUT[kind].map((ids) => ({ stageId: ids[0]?.split("-")[0] ?? "", matches: ids.map(matchOf) }))
}
