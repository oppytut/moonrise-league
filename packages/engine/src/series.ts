import type { Stream } from "./random.ts"
import type { SeriesResult } from "./types.ts"
import { WIN_PPM } from "./win-table.ts"

const PPM = 1000000
const MAX_DIFF = 400

export interface SeriesInput {
  readonly ovr10: readonly [number, number]
  readonly bestOf: SeriesResult["bestOf"]
  readonly gameBonuses10?: readonly [readonly number[], readonly number[]]
}

export interface PlayedGame {
  readonly winner: 0 | 1
  readonly winPpm: number
}

export function winPpm(diff10: number): number {
  const ppm = WIN_PPM[Math.min(MAX_DIFF, Math.abs(diff10))]
  if (ppm === undefined) throw new RangeError("the strength difference must be an integer")
  return diff10 >= 0 ? ppm : PPM - ppm
}

export function playSeries(input: SeriesInput, rng: Stream): readonly PlayedGame[] {
  const { ovr10, bestOf, gameBonuses10 } = input
  const needed = (bestOf + 1) / 2
  const wins: [number, number] = [0, 0]
  const games: PlayedGame[] = []
  while (wins[0] < needed && wins[1] < needed) {
    const bonus = (side: 0 | 1): number => gameBonuses10?.[side][games.length] ?? 0
    const chance = winPpm(ovr10[0] + bonus(0) - ovr10[1] - bonus(1))
    const winner = rng.int(PPM) < chance ? 0 : 1
    wins[winner]++
    games.push({ winner, winPpm: winner === 0 ? chance : PPM - chance })
  }
  return games
}
