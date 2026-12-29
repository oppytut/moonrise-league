import type { Action } from "@moonrise/engine"
import { describe, expect, test } from "vitest"
import { newConfig } from "./config.ts"
import { parseHistory, parseRun, parseSettings, stagesPlayed } from "./records.ts"
import { config, START, summary } from "./test-kit.ts"

const everyAction: readonly Action[] = [
  { t: "league", seasonId: "s4", teamId: "t1" },
  { t: "spin" },
  { t: "reroll" },
  { t: "pick", playerId: "p1", slot: "SUB" },
  { t: "undo" },
  { t: "takeCoach", coachId: "c1" },
  { t: "set", slot: "EXP", playerId: null },
  { t: "set", slot: "EXP", playerId: "p2" },
  { t: "setCoach", coachId: null },
  { t: "setCoach", coachId: "c2" },
  { t: "start" },
  { t: "play" },
  { t: "swap", role: "ROAM" },
  { t: "midSpin" },
  { t: "midPick", playerId: "p3", slot: "MID" },
  { t: "midSkip" },
]

const run = { v: 1, savedAt: START, config: config("a"), actions: everyAction, name: "Sari", watched: 1 }
const entry = { v: 1, finishedAt: START, config: config("a"), actions: everyAction, name: "Sari", summary }

describe("parseRun", () => {
  test("accepts every action of the engine unchanged", () => {
    expect(parseRun(run)).toEqual({ kind: "ok", value: run })
  })

  test("drops members that the format does not have, so derived state never comes back", () => {
    expect(parseRun({ ...run, table: [], config: { ...run.config, extra: 1 } })).toEqual({ kind: "ok", value: run })
  })

  test.each([
    ["null", null],
    ["an array", []],
    ["no v", { ...run, v: undefined }],
    ["v 0", { ...run, v: 0 }],
    ["v as text", { ...run, v: "1" }],
    ["savedAt as text", { ...run, savedAt: "today" }],
    ["unknown mode", { ...run, config: { ...run.config, mode: "easy" } }],
    ["a seed the engine rejects", { ...run, config: { ...run.config, draftSeed: "a b" } }],
    ["missing engine version", { ...run, config: { ...run.config, engineVersion: undefined } }],
    ["actions that are no list", { ...run, actions: {} }],
    ["an unknown action type", { ...run, actions: [{ t: "win" }] }],
    ["an inherited name as action type", { ...run, actions: [{ t: "toString" }] }],
    ["a pick without a player", { ...run, actions: [{ t: "pick", slot: "EXP" }] }],
    ["a pick into an unknown slot", { ...run, actions: [{ t: "pick", playerId: "p1", slot: "TOP" }] }],
    ["a swap with the reserve slot", { ...run, actions: [{ t: "swap", role: "SUB" }] }],
    ["no name", { ...run, name: undefined }],
    ["negative watched", { ...run, watched: -1 }],
    ["fractional watched", { ...run, watched: 0.5 }],
    ["more stages watched than played", { ...run, watched: 2 }],
  ])("rejects %s", (_label, value) => {
    expect(parseRun(value)).toEqual({ kind: "invalid" })
  })

  test("reports a newer version instead of judging its content", () => {
    expect(parseRun({ v: 2, anything: true })).toEqual({ kind: "newer" })
  })
})

describe("parseHistory", () => {
  test("keeps the readable seasons when one entry is damaged", () => {
    const damaged = { ...entry, summary: { ...summary, won: "nine" } }
    expect(parseHistory([damaged, entry])).toEqual({ entries: [entry], damaged: true, newer: false })
  })

  test("keeps the readable seasons when one entry is newer", () => {
    expect(parseHistory([{ v: 2 }, entry])).toEqual({ entries: [entry], damaged: false, newer: true })
  })

  test("recognises a newer format of the whole list", () => {
    expect(parseHistory({ v: 2, seasons: [] })).toEqual({ entries: [], damaged: false, newer: true })
  })

  test("accepts an event place and a missing season MVP", () => {
    const champion = { ...entry, summary: { ...summary, eventPlace: [1, 1], mvp: null } }
    expect(parseHistory([champion])).toEqual({ entries: [champion], damaged: false, newer: false })
  })

  test.each([
    ["a list that is none", {}],
    ["a Practice season", [{ ...entry, config: config("a", "practice") }]],
    ["a reversed place", [{ ...entry, summary: { ...summary, place: [6, 5] } }]],
    [
      "an unknown roster slot",
      [{ ...entry, summary: { ...summary, roster: [{ slot: "TOP", name: "a", team: "b" }] } }],
    ],
    ["moons that are no booleans", [{ ...entry, summary: { ...summary, moons: [1] } }]],
    ["an unknown catalog kind", [{ ...entry, summary: { ...summary, kind: "demo" } }]],
  ])("drops %s", (_label, value) => {
    expect(parseHistory(value)).toEqual({ entries: [], damaged: true, newer: false })
  })
})

describe("parseSettings", () => {
  test("accepts the documented speeds only", () => {
    expect(parseSettings({ v: 1, speed: 4, highlights: false })).toEqual({
      kind: "ok",
      value: { v: 1, speed: 4, highlights: false },
    })
    expect(parseSettings({ v: 1, speed: 3, highlights: false })).toEqual({ kind: "invalid" })
    expect(parseSettings({ v: 1, speed: 1, highlights: "yes" })).toEqual({ kind: "invalid" })
    expect(parseSettings({ v: 2 })).toEqual({ kind: "newer" })
  })
})

test("stagesPlayed counts the play actions", () => {
  expect(stagesPlayed([{ t: "start" }, { t: "play" }, { t: "swap", role: "EXP" }, { t: "play" }])).toBe(2)
})

test("newConfig draws two independent seeds of 16 hexadecimal characters", () => {
  const first = newConfig("hard", "0a1b2c3d")
  const second = newConfig("hard", "0a1b2c3d")
  expect(first).toMatchObject({ mode: "hard", engineVersion: "1.0.0", catalogVersion: "0a1b2c3d" })
  const seeds = [first.draftSeed, first.seasonSeed, second.draftSeed, second.seasonSeed]
  for (const seed of seeds) expect(seed).toMatch(/^[0-9a-f]{16}$/)
  expect(new Set(seeds).size).toBe(4)
})
