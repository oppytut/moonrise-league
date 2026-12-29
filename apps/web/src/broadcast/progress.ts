import { digest, type GameEvent, type SeriesResult } from "@moonrise/engine"
import { needsBroadcast } from "./timeline.ts"

export type StepKind = "card" | "game" | "pause" | "done"

export interface Cursor {
  readonly series: number
  readonly game: number
  readonly kind: StepKind
}

export const DWELL_MS: Readonly<Record<"card" | "pause", number>> = { card: 1200, pause: 2500 }

function seriesAt(stage: readonly SeriesResult[], index: number): SeriesResult {
  const series = stage[index]
  if (!series) throw new RangeError(`no series at ${index}`)
  return series
}

export function finished(stage: readonly SeriesResult[]): Cursor {
  const last = stage.length - 1
  return { series: last, game: seriesAt(stage, last).games.length - 1, kind: "done" }
}

export function openSeries(stage: readonly SeriesResult[], index: number, highlightsOnly: boolean): Cursor {
  if (index >= stage.length) return finished(stage)
  const series = seriesAt(stage, index)
  const isWatched = !highlightsOnly || needsBroadcast(series)
  return { series: index, game: isWatched ? 0 : series.games.length - 1, kind: isWatched ? "game" : "card" }
}

export function nextStep(stage: readonly SeriesResult[], cursor: Cursor, highlightsOnly: boolean): Cursor {
  const isLastGame = cursor.game === seriesAt(stage, cursor.series).games.length - 1
  const isLastSeries = cursor.series === stage.length - 1
  switch (cursor.kind) {
    case "card":
      return openSeries(stage, cursor.series + 1, highlightsOnly)
    case "game":
      return isLastGame && isLastSeries ? finished(stage) : { ...cursor, kind: "pause" }
    case "pause":
      return isLastGame
        ? openSeries(stage, cursor.series + 1, highlightsOnly)
        : { series: cursor.series, game: cursor.game + 1, kind: "game" }
    case "done":
      return cursor
  }
}

/** Games of the current series whose result may be shown. */
export function gamesDecided({ game, kind }: Cursor): number {
  return kind === "game" ? game : game + 1
}

export function seriesScore(series: SeriesResult, decided: number): readonly [number, number] {
  const score: [number, number] = [0, 0]
  for (const game of series.games.slice(0, decided)) score[game.winner]++
  return score
}

export function pickLine<T>(event: GameEvent, lines: readonly T[]): T {
  const line = lines[Number.parseInt(digest(event), 16) % lines.length]
  if (line === undefined) throw new RangeError("no commentary line")
  return line
}
