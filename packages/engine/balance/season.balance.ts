import { availableParallelism } from "node:os"
import { Worker } from "node:worker_threads"
import { beforeAll, expect, test } from "vitest"
import type { Mode } from "../src/index.ts"
import type { BotName } from "./bots.ts"
import type { Shard, Tally } from "./shard.ts"

const SEASON_ID = "s4"
const SHARD_SEASONS = 250
const WORKERS = availableParallelism()
const LIMIT_MS = 300_000

const PLAN: readonly { readonly bot: BotName; readonly mode: Mode; readonly seasons: number }[] = [
  { bot: "random", mode: "normal", seasons: 2000 },
  { bot: "blind", mode: "normal", seasons: 2000 },
  { bot: "clue", mode: "normal", seasons: 6000 },
  { bot: "sharp", mode: "hard", seasons: 2000 },
]

type Results = Readonly<Record<BotName, Tally>>

interface Window {
  readonly what: string
  readonly value: (results: Results) => number
  readonly low: number
  readonly high: number
}

const meanWins = ({ wins, seasons }: Tally): number => wins / seasons
const percent = (count: number, { seasons }: Tally): number => (100 * count) / seasons
const titles = (tally: Tally): number => percent(tally.titles, tally)

const WINDOWS: readonly Window[] = [
  { what: "random mean wins", value: ({ random }) => meanWins(random), low: 6.8, high: 8.8 },
  { what: "random titles %", value: ({ random }) => titles(random), low: 0, high: 5 },
  { what: "clue mean wins", value: ({ clue }) => meanWins(clue), low: 9.2, high: 11.2 },
  { what: "clue titles %", value: ({ clue }) => titles(clue), low: 8, high: 14 },
  { what: "clue perfect seasons", value: ({ clue }) => clue.perfect, low: 3, high: 60 },
  { what: "clue minus blind titles %", value: ({ clue, blind }) => titles(clue) - titles(blind), low: 3, high: 100 },
  { what: "sharp mean wins", value: ({ sharp }) => meanWins(sharp), low: 8.9, high: 11.2 },
  { what: "sharp titles %", value: ({ sharp }) => titles(sharp), low: 4, high: 13 },
]

function runShard(shard: Shard): Promise<Tally> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./shard.ts", import.meta.url), { workerData: shard })
    worker.once("message", resolve)
    worker.once("error", reject)
  })
}

function add(a: Tally, b: Tally): Tally {
  return {
    seasons: a.seasons + b.seasons,
    wins: a.wins + b.wins,
    playoffs: a.playoffs + b.playoffs,
    titles: a.titles + b.titles,
    perfect: a.perfect + b.perfect,
    offers: a.offers + b.offers,
    milliseconds: a.milliseconds + b.milliseconds,
  }
}

async function measure(): Promise<Results> {
  const none: Tally = { seasons: 0, wins: 0, playoffs: 0, titles: 0, perfect: 0, offers: 0, milliseconds: 0 }
  const results: Record<BotName, Tally> = { random: none, blind: none, clue: none, sharp: none }
  const shards = PLAN.flatMap(({ bot, mode, seasons }) =>
    Array.from({ length: Math.ceil(seasons / SHARD_SEASONS) }, (_, i): Shard => {
      const from = i * SHARD_SEASONS
      return { bot, mode, seasonId: SEASON_ID, from, to: Math.min(seasons, from + SHARD_SEASONS) }
    }),
  )
  const work = async (): Promise<void> => {
    for (let shard = shards.pop(); shard !== undefined; shard = shards.pop()) {
      const tally = await runShard(shard)
      results[shard.bot] = add(results[shard.bot], tally)
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, work))
  return results
}

function table(rows: readonly (readonly string[])[]): string {
  const widths = (rows[0] ?? []).map((_, column) => Math.max(...rows.map((row) => (row[column] ?? "").length)))
  return rows
    .map((row) => row.map((cell, i) => (i === 0 ? cell.padEnd(widths[i] ?? 0) : cell.padStart(widths[i] ?? 0))))
    .map((cells) => cells.join("  "))
    .join("\n")
}

function report(results: Results): string {
  const seasons = PLAN.map(({ bot, mode }) => {
    const tally = results[bot]
    return [
      bot,
      mode,
      `${tally.seasons}`,
      meanWins(tally).toFixed(2),
      `${percent(tally.playoffs, tally).toFixed(1)}%`,
      `${titles(tally).toFixed(2)}%`,
      `${tally.perfect}`,
      `${percent(tally.offers, tally).toFixed(1)}%`,
      (tally.milliseconds / tally.seasons).toFixed(1),
    ]
  })
  const windows = WINDOWS.map(({ what, value, low, high }) => {
    const measured = value(results)
    return [what, measured.toFixed(2), `${low}`, `${high}`, Math.min(measured - low, high - measured).toFixed(2)]
  })
  return [
    table([
      ["bot", "mode", "seasons", "mean wins", "playoffs", "titles", "perfect", "mid offer", "ms/season"],
      ...seasons,
    ]),
    table([["window", "measured", "low", "high", "room to nearest edge"], ...windows]),
  ].join("\n\n")
}

let results: Results

beforeAll(async () => {
  results = await measure()
  console.log(report(results))
}, LIMIT_MS)

test.each(WINDOWS)("$what is from $low to $high", ({ value, low, high }) => {
  const measured = value(results)
  expect(measured).toBeGreaterThanOrEqual(low)
  expect(measured).toBeLessThanOrEqual(high)
})
