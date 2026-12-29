/**
 * Six runs on a frozen catalog, stored as config + actions + digest in `golden/`. A digest changes only together with
 * `ENGINE_VERSION`. Never edit the files by hand; rewrite them all on purpose from the root of the repository:
 *
 *   PowerShell: $env:UPDATE_GOLDEN = "1"; pnpm test packages/engine/test/golden.test.ts; Remove-Item Env:UPDATE_GOLDEN
 *   POSIX:      UPDATE_GOLDEN=1 pnpm test packages/engine/test/golden.test.ts
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { describe, expect, test } from "vitest"
import { type BotName, bots, configFor, playRun } from "../balance/bots.ts"
import {
  type Action,
  type Catalog,
  digest,
  EngineError,
  legal,
  type Mode,
  type RunConfig,
  type RunState,
  replay,
} from "../src/index.ts"

interface GoldenRun {
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly digest: string
}

interface Recipe {
  readonly name: string
  readonly seed: string
  readonly mode: Mode
  readonly bot: BotName
  readonly seasonId: string
  readonly teams: 8 | 9
}

const RECIPES: readonly Recipe[] = [
  { name: "normal-8", seed: "golden-normal-8-4", mode: "normal", bot: "clue", seasonId: "s2", teams: 8 },
  { name: "normal-9", seed: "golden-normal-9-5", mode: "normal", bot: "blind", seasonId: "s4", teams: 9 },
  { name: "hard-8", seed: "golden-hard-8-19", mode: "hard", bot: "random", seasonId: "s1", teams: 8 },
  { name: "hard-9", seed: "golden-hard-9-5", mode: "hard", bot: "sharp", seasonId: "s4", teams: 9 },
  { name: "practice-8", seed: "golden-practice-8-1", mode: "practice", bot: "clue", seasonId: "s2", teams: 8 },
  { name: "practice-9", seed: "golden-practice-9-3", mode: "practice", bot: "clue", seasonId: "s3", teams: 9 },
]

const folder = new URL("./golden/", import.meta.url)
const fileOf = (name: string): URL => new URL(`${name}.json`, folder)
const catalog: Catalog = JSON.parse(readFileSync(new URL("./fixtures/catalog.json", import.meta.url), "utf8"))

const digestOf = ({ series, table, league, event }: RunState): string => digest({ series, table, league, event })

function spaced(value: object): string {
  const members = Object.entries(value).map(([key, member]) => `${JSON.stringify(key)}: ${JSON.stringify(member)}`)
  return `{ ${members.join(", ")} }`
}

function format({ config, actions, digest: result }: GoldenRun): string {
  const settings = JSON.stringify(config, null, 2).replaceAll("\n", "\n  ")
  const steps = actions.map((action) => `    ${spaced(action)}`).join(",\n")
  return `{\n  "config": ${settings},\n  "actions": [\n${steps}\n  ],\n  "digest": "${result}"\n}\n`
}

if (process.env.UPDATE_GOLDEN === "1") {
  for (const { name, seed, mode, bot, seasonId } of RECIPES) {
    const { config, actions, state } = playRun(configFor(mode, seed, catalog), catalog, bots[bot], {
      seasonId,
    })
    writeFileSync(fileOf(name), format({ config, actions, digest: digestOf(state) }))
  }
}

const read = (name: string): GoldenRun => JSON.parse(readFileSync(fileOf(name), "utf8"))

function outcome({ config }: GoldenRun, actions: readonly Action[]): string {
  try {
    return digestOf(replay(config, actions, catalog))
  } catch (error) {
    if (error instanceof EngineError) return error.code
    throw error
  }
}

test("the folder holds exactly the six runs", () => {
  expect(readdirSync(folder).sort()).toEqual(RECIPES.map(({ name }) => `${name}.json`).sort())
})

test("the runs together reroll, swap, and take and refuse the mid-season change", () => {
  const used = new Set(RECIPES.flatMap(({ name }) => read(name).actions.map(({ t }) => t)))
  expect([...used]).toEqual(expect.arrayContaining(["reroll", "swap", "midSpin", "midPick", "midSkip"]))
})

describe.each(RECIPES)("$name", ({ name, mode, teams }) => {
  const run = read(name)

  test(`replays a whole ${mode} season of ${teams} teams to its digest`, () => {
    const state = replay(run.config, run.actions, catalog)
    expect(state).toMatchObject({ phase: "done", config: { mode } })
    expect(state.table).toHaveLength(teams)
    expect(digestOf(state)).toBe(run.digest)
  })

  test("another player in the first starting slot gives another digest or an illegal run", () => {
    const at = run.actions.findIndex(({ t }) => t === "pick" || t === "set")
    const action = run.actions[at]
    if (action?.t !== "pick" && action?.t !== "set") throw new RangeError("the run picks nobody")
    const before = replay(run.config, run.actions.slice(0, at), catalog)
    const other = legal(before, catalog).options.find(
      ({ playerId, slots }) => playerId !== action.playerId && slots.some(({ slot }) => slot === action.slot),
    )
    if (other === undefined) throw new RangeError("nobody else fits the slot")
    const changed = run.actions.with(at, { ...action, playerId: other.playerId })
    expect(outcome(run, run.actions)).toBe(run.digest)
    expect(outcome(run, changed)).not.toBe(run.digest)
  })
})
