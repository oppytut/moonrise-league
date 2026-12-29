import type { GameResult, SeriesResult } from "@moonrise/engine"
import { describe, expect, test } from "vitest"
import { eventLines } from "../copy/id/broadcast.ts"
import { type Cursor, gamesDecided, nextStep, openSeries, pickLine, seriesScore } from "./progress.ts"

const game = (no: number, winner: 0 | 1): GameResult => ({
  no,
  winner,
  tone: "normal",
  seconds: 600,
  events: [{ k: "base", at: 600, side: winner }],
  mvp: "MID",
})

const lineup = { EXP: "a", JGL: "b", MID: "c", GOLD: "d", ROAM: "e" }

const series = (winners: readonly (0 | 1)[]): SeriesResult => ({
  id: "w1-0",
  stageId: "w1",
  teamIds: ["me", "them"],
  ovr10: [800, 800],
  lineups: [lineup, lineup],
  bestOf: 3,
  games: winners.map((winner, i) => game(i + 1, winner)),
  winner: winners.at(-1) ?? 0,
})

function walk(stage: readonly SeriesResult[], highlightsOnly: boolean): string[] {
  let cursor: Cursor = openSeries(stage, 0, highlightsOnly)
  const steps = [`${cursor.series}.${cursor.game}.${cursor.kind}`]
  while (cursor.kind !== "done") {
    cursor = nextStep(stage, cursor, highlightsOnly)
    steps.push(`${cursor.series}.${cursor.game}.${cursor.kind}`)
  }
  return steps
}

describe("stage sequence", () => {
  const stage = [series([0, 0]), series([0, 1, 0])]

  test("highlights show a sweep as a card and a decider as games with pauses", () => {
    expect(walk(stage, true)).toEqual([
      "0.1.card",
      "1.0.game",
      "1.0.pause",
      "1.1.game",
      "1.1.pause",
      "1.2.game",
      "1.2.done",
    ])
  })

  test("without highlights every game is watched, with a pause between series too", () => {
    expect(walk(stage, false)).toEqual([
      "0.0.game",
      "0.0.pause",
      "0.1.game",
      "0.1.pause",
      "1.0.game",
      "1.0.pause",
      "1.1.game",
      "1.1.pause",
      "1.2.game",
      "1.2.done",
    ])
  })

  test("a running game does not count in the series score", () => {
    const decider = series([0, 1, 0])
    expect(seriesScore(decider, gamesDecided({ series: 0, game: 2, kind: "game" }))).toEqual([1, 1])
    expect(seriesScore(decider, gamesDecided({ series: 0, game: 2, kind: "done" }))).toEqual([2, 1])
  })
})

describe("commentary", () => {
  test.each(Object.entries(eventLines))("%s has at least 3 lines", (_, lines) => {
    expect(new Set(lines.map((line) => line({ team: "T", killer: "K", victim: "V" }))).size).toBeGreaterThanOrEqual(3)
  })

  test("the same event always reads the same line", () => {
    const event = { k: "tower", at: 700, side: 1 } as const
    expect(pickLine(event, eventLines.tower)).toBe(pickLine({ ...event }, eventLines.tower))
  })
})
