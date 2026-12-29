import { readFileSync } from "node:fs"
import { parentPort, workerData } from "node:worker_threads"
import { type Catalog, ME, type Mode, type RunState } from "../src/index.ts"
import { type BotName, bots, configFor, playRun } from "./bots.ts"

export interface Shard {
  readonly bot: BotName
  readonly mode: Mode
  readonly seasonId: string
  readonly from: number
  readonly to: number
}

export interface Tally {
  readonly seasons: number
  readonly wins: number
  readonly playoffs: number
  readonly titles: number
  readonly perfect: number
  readonly offers: number
  readonly milliseconds: number
}

const catalog: Catalog = JSON.parse(readFileSync(new URL("../test/fixtures/catalog.json", import.meta.url), "utf8"))

const leagueIsOver = (state: RunState): boolean => state.stage === "e1"

function playShard({ bot, mode, seasonId, from, to }: Shard): Tally {
  const base = configFor(mode, bot, catalog)
  const started = performance.now()
  const totals = { wins: 0, playoffs: 0, titles: 0, perfect: 0, offers: 0 }
  for (let i = from; i < to; i++) {
    const config = { ...base, draftSeed: `${bot}-${i}-draft`, seasonSeed: `${bot}-${i}-season` }
    const { state, actions } = playRun(config, catalog, bots[bot], { until: leagueIsOver, seasonId })
    const row = state.table.find(({ teamId }) => teamId === ME)
    const place = state.league[ME]
    if (row === undefined || place === undefined) throw new RangeError(`season ${i} of ${bot} has no result`)
    totals.wins += row.won
    totals.playoffs += place[0] <= 6 ? 1 : 0
    totals.titles += place[0] === 1 ? 1 : 0
    totals.perfect += row.lost === 0 ? 1 : 0
    totals.offers += actions.some(({ t }) => t === "midSpin" || t === "midSkip") ? 1 : 0
  }
  return { ...totals, seasons: to - from, milliseconds: performance.now() - started }
}

parentPort?.postMessage(playShard(workerData))
