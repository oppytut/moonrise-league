import { readFileSync } from "node:fs"
import type {
  Action,
  Catalog,
  CoachEntry,
  GameEvent,
  GameResult,
  Legal,
  Mode,
  OvrPart,
  Phase,
  Place,
  PlayerEntry,
  PlayerOption,
  PlayerStat,
  Role,
  RunConfig,
  RunState,
  SeasonEntry,
  SeriesResult,
  SkillId,
  Slot,
  Standing,
  TeamSeason,
} from "@moonrise/engine"
import * as engine from "@moonrise/engine"
import * as fc from "fast-check"
import { describe, expect, expectTypeOf, test } from "vitest"
import { randomRun } from "./random-run.ts"

const { createRun, digest, legal, reduce, replay } = engine
const catalog: Catalog = JSON.parse(readFileSync(new URL("../../data/catalogs/sample.json", import.meta.url), "utf8"))
const MODES: readonly Mode[] = ["normal", "hard", "practice"]
const config: RunConfig = {
  mode: "normal",
  draftSeed: "draft",
  seasonSeed: "season",
  engineVersion: engine.ENGINE_VERSION,
  catalogVersion: digest(catalog),
}
const failure = (code: engine.EngineErrorCode, message: RegExp) =>
  expect.objectContaining({ code, message: expect.stringMatching(message) })

const EVERY_ACTION: Readonly<Record<Action["t"], true>> = {
  league: true,
  spin: true,
  reroll: true,
  pick: true,
  undo: true,
  takeCoach: true,
  set: true,
  setCoach: true,
  start: true,
  play: true,
  swap: true,
  midSpin: true,
  midPick: true,
  midSkip: true,
}

test("200 random runs that use every action are replayed to the state reached step by step", {
  timeout: 120_000,
}, () => {
  const used = new Set<string>()
  for (let i = 0; i < 200; i++) {
    const run = randomRun(MODES[i % 3] ?? "normal", `run-${i}`, catalog)
    for (const action of run.actions) {
      used.add(action.t)
      if (action.t === "set" && action.playerId === null) used.add("set to null")
      if (action.t === "setCoach" && action.coachId === null) used.add("setCoach to null")
    }
    expect(replay(run.config, run.actions, catalog)).toEqual(run.state)
  }
  expect([...used].sort()).toEqual([...Object.keys(EVERY_ACTION), "set to null", "setCoach to null"].sort())
})

test("any prefix of a run replays to a state whose next recorded action is offered once", {
  timeout: 60_000,
}, async () => {
  await fc.assert(
    fc.property(fc.constantFrom(...MODES), fc.nat(9999), fc.nat(), (mode, n, cut) => {
      const { config: played, actions } = randomRun(mode, `prefix-${n}`, catalog)
      const at = cut % actions.length
      const offered = legal(replay(played, actions.slice(0, at), catalog), catalog).actions
      expect(offered.filter((t) => t === actions[at]?.t)).toHaveLength(1)
      expect(new Set(offered).size).toBe(offered.length)
    }),
    { seed: 16, numRuns: 100 },
  )
})

describe("createRun", () => {
  test("starts the draft of the config it was given", () => {
    expect(createRun(config, catalog)).toMatchObject({ config, phase: "spin", seasonId: "s4", series: [] })
    expect(createRun({ ...config, mode: "practice" }, catalog).phase).toBe("build")
  })

  test.each([
    ["another engine version", { engineVersion: "0.9.0" }, "VERSION_MISMATCH", /0\.9\.0/],
    ["another catalog version", { catalogVersion: "00000000" }, "VERSION_MISMATCH", /00000000/],
    ["an empty seed", { draftSeed: "" }, "BAD_CONFIG", /seed/],
    ["a seed with a space", { seasonSeed: "a b" }, "BAD_CONFIG", /seed/],
    ["a seed of 65 characters", { seasonSeed: "a".repeat(65) }, "BAD_CONFIG", /seed/],
  ] as const)("refuses %s, and so does replay", (_label, change, code, message) => {
    expect(() => createRun({ ...config, ...change }, catalog)).toThrow(failure(code, message))
    expect(() => replay({ ...config, ...change }, [], catalog)).toThrow(failure(code, message))
  })

  test("refuses a mode that only broken data can hold", () => {
    const broken: RunConfig = { ...config, ...JSON.parse('{"mode":"daily"}') }
    expect(() => createRun(broken, catalog)).toThrow(failure("BAD_CONFIG", /daily/))
  })

  test("notices one changed name in the catalog", () => {
    const [first, ...others] = catalog.teams
    if (first === undefined) throw new RangeError("the sample has no teams")
    const edited: Catalog = { ...catalog, teams: [{ ...first, name: "Nama Baru" }, ...others] }
    expect(() => createRun(config, edited)).toThrow(failure("VERSION_MISMATCH", /catalog/))
  })
})

describe("replay", () => {
  test("names the index of an illegal action in the middle", () => {
    const { config: played, actions } = randomRun("normal", "broken", catalog)
    const at = actions.findIndex(({ t }) => t === "play") + 3
    const broken: readonly Action[] = [...actions.slice(0, at), { t: "spin" }, ...actions.slice(at)]
    expect(() => replay(played, broken, catalog)).toThrow(
      failure("ILLEGAL_ACTION", new RegExp(`^action ${at} \\(spin\\)`)),
    )
  })
})

test("season actions are illegal in the draft and draft actions are illegal in the season", () => {
  const draft = createRun(config, catalog)
  for (const t of ["start", "play", "midSpin", "midSkip"] as const)
    expect(() => reduce(draft, { t }, catalog), t).toThrow(failure("ILLEGAL_ACTION", new RegExp(t)))
  const { state } = randomRun("normal", "over", catalog)
  for (const t of ["spin", "reroll", "undo", "start", "play"] as const)
    expect(() => reduce(state, { t }, catalog), t).toThrow(failure("ILLEGAL_ACTION", new RegExp(t)))
})

describe("the package entry", () => {
  test.each([
    "createRun",
    "reduce",
    "replay",
    "legal",
    "ratingsVisible",
    "ovrParts",
    "predictTable",
    "seasonStats",
    "seasonMvp",
    "drawnTeamId",
    "digest",
    "EngineError",
    "stream",
    "tellGame",
    "foldStats",
    "highlights",
    "mvpOf",
    "chemistry",
    "penalty",
    "price",
    "stageIds",
    "teamOvr10",
    "myTeam",
    "findPlayer",
    "findTeam",
    "leagueTeams",
  ] as const)("exports the function %s", (name) => {
    expect(new Map<string, unknown>(Object.entries(engine)).get(name)).toBeTypeOf("function")
  })

  test("names the own team and every type of the contract", () => {
    expect(engine.ME).toBe("me")
    expectTypeOf<
      | [Role, Slot, Mode, SkillId, PlayerEntry, CoachEntry, TeamSeason, SeasonEntry, Catalog, RunConfig, Action]
      | [
          Phase,
          GameEvent,
          GameResult,
          SeriesResult,
          Place,
          Standing,
          RunState,
          PlayerOption,
          Legal,
          OvrPart,
          PlayerStat,
        ]
    >().not.toBeAny()
  })
})
