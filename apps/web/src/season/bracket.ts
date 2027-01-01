import { ME, type SeriesResult } from "@moonrise/engine"
import { seriesScore } from "../broadcast/progress.ts"
import { season as copy } from "../copy/id/season.ts"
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

/** Where a team comes from that is not known yet: the league table, or an earlier series of the same format. */
export type Origin =
  { readonly from: "rank"; readonly rank: number } | { readonly from: "winner" | "loser"; readonly seriesId: string }

const ranked = (rank: number): Origin => ({ from: "rank", rank })
const winner = (seriesId: string): Origin => ({ from: "winner", seriesId })
const loser = (seriesId: string): Origin => ({ from: "loser", seriesId })

/** The engine keeps its bracket to itself, so a test compares these with the series it plays. */
export const ORIGINS: Readonly<Record<string, readonly [Origin, Origin]>> = {
  "p2-0": [ranked(1), winner("p1-1")],
  "p2-1": [ranked(2), winner("p1-0")],
  "p3-0": [winner("p2-0"), winner("p2-1")],
  "p3-1": [loser("p2-0"), loser("p2-1")],
  "p4-0": [loser("p3-0"), winner("p3-1")],
  "p5-0": [winner("p3-0"), winner("p4-0")],
  "e2-0": [winner("e1-0"), winner("e1-1")],
  "e2-1": [winner("e1-2"), winner("e1-3")],
  "e2-2": [loser("e1-0"), loser("e1-1")],
  "e2-3": [loser("e1-2"), loser("e1-3")],
  "e3-0": [winner("e2-2"), loser("e2-1")],
  "e3-1": [winner("e2-3"), loser("e2-0")],
  "e4-0": [winner("e2-0"), winner("e2-1")],
  "e4-1": [winner("e3-0"), winner("e3-1")],
  "e5-0": [loser("e4-0"), winner("e4-1")],
  "e6-0": [winner("e4-0"), winner("e5-0")],
}

const TWIN_LETTERS = "ABCD"

/** The name of a series in the bracket, with a letter where its round holds more than one of that name. */
export function bracketName(seriesId: string): string {
  const name = copy.bracket.series(seriesId)
  const round = Object.values(LAYOUT)
    .flat()
    .find((ids) => ids.includes(seriesId))
  const twins = round?.filter((id) => copy.bracket.series(id) === name) ?? []
  return twins.length < 2 ? name : `${name}\u00a0${TWIN_LETTERS.charAt(twins.indexOf(seriesId))}`
}

export function originText(origin: Origin): string {
  switch (origin.from) {
    case "rank":
      return copy.bracket.ranked(origin.rank)
    case "winner":
      return copy.bracket.winnerOf(bracketName(origin.seriesId))
    case "loser":
      return copy.bracket.loserOf(bracketName(origin.seriesId))
  }
}

export interface BracketSide {
  /** Null while the engine has not decided who plays here. */
  readonly teamId: string | null
  /** Set only while the team is unknown. */
  readonly origin: Origin | null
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

const UNKNOWN: BracketSide = { teamId: null, origin: null, wins: null, isWinner: false }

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
        origin: null,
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
    const side = (index: 0 | 1): BracketSide => ({ ...UNKNOWN, origin: ORIGINS[id]?.[index] ?? null })
    return { id, status: "later", isMine: false, sides: [side(0), side(1)] }
  }
  return LAYOUT[kind].map((ids) => ({ stageId: ids[0]?.split("-")[0] ?? "", matches: ids.map(matchOf) }))
}
