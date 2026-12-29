import { readFileSync } from "node:fs"
import {
  type Action,
  type Catalog,
  createRun,
  legal,
  ME,
  type RunState,
  reduce,
  replay,
  type SeriesResult,
} from "@moonrise/engine"
import { describe, expect, test, vi } from "vitest"
import { type PlayedRun, randomRun } from "../../../../packages/engine/test/random-run.ts"
import {
  checkpointKey,
  nextStage,
  outlook,
  replaceChoices,
  reserveForm,
  seasonRedirect,
  seasonStages,
  stageBroadcast,
  swapOffers,
} from "./model.ts"

vi.setConfig({ testTimeout: 60_000 })

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)

const runs: readonly PlayedRun[] = Array.from({ length: 12 }, (_, i) =>
  randomRun(i % 2 === 0 ? "normal" : "hard", `season-${i}`, catalog),
)

/** Every state of a run together with the action taken from it. */
function steps({ config, actions }: PlayedRun): readonly { state: RunState; action: Action; at: number }[] {
  let state = createRun(config, catalog)
  return actions.map((action, at) => {
    const step = { state, action, at }
    state = reduce(state, action, catalog)
    return step
  })
}

const isMine = ({ teamIds }: SeriesResult) => teamIds.includes(ME)

describe("a stage for the broadcast", () => {
  test("is the same series the run played, so a reload offers the same broadcast", () => {
    for (const run of runs.slice(0, 4)) {
      const stages = seasonStages(run.state, catalog)
      stages.forEach((stageId, index) => {
        const stage = stageBroadcast(run, index, catalog)
        const played = run.state.series.filter((series) => series.stageId === stageId)

        expect(stage.stageId).toBe(stageId)
        expect([...stage.series.map(({ result }) => result), ...stage.results]).toEqual(
          expect.arrayContaining([...played]),
        )
        expect(stage.series.map(({ result }) => result)).toEqual(played.filter(isMine))
        expect(stage.results).toEqual(played.filter((series) => !isMine(series)))
      })
    }
  })

  test("carries the table before and after, and form steps between -4 and 4", () => {
    const [run] = runs
    if (!run) throw new Error("no run")
    const first = stageBroadcast(run, 0, catalog)
    const second = stageBroadcast(run, 1, catalog)
    const steps = first.series.flatMap(({ form }) => form.flatMap((side) => Object.values(side)))

    expect(first.table.before).toEqual([])
    expect(second.table.before).toEqual(first.table.after)
    expect(second.stats.before).toEqual(first.stats.after)
    expect(steps.every((step) => Number.isInteger(step) && Math.abs(step) <= 4)).toBe(true)
    expect(steps.some((step) => step !== 0)).toBe(true)
  })
})

describe("what is still to come", () => {
  test("says a team is out exactly when the run gives it no further match", () => {
    let outs = 0
    for (const run of runs) {
      for (const { state } of steps(run)) {
        if (state.phase !== "between") continue
        const { exit, moons, moonTotal } = outlook(state, catalog)
        const later = run.state.series.slice(state.series.length).some(isMine)

        expect(exit !== null).toBe(!later)
        expect(moons.length).toBeLessThanOrEqual(moonTotal)
        expect([14, 16]).toContain(moonTotal)
        if (exit) outs++
      }
    }
    expect(outs).toBeGreaterThan(0)
  })

  test("names the opponents the next stage really has, and the OVR of its first match", () => {
    for (const run of runs.slice(0, 4)) {
      for (const { state, action } of steps(run)) {
        if (action.t !== "play") continue
        const actual = reduce(state, action, catalog).series.slice(state.series.length).filter(isMine)
        const next = nextStage(state, catalog)

        expect(next.matches.map(({ seriesId }) => seriesId)).toEqual(actual.map(({ id }) => id))
        const first = actual[0]
        expect(next.ovr10).toBe(first ? first.ovr10[first.teamIds[0] === ME ? 0 : 1] : null)
      }
    }
  })
})

describe("the checkpoint", () => {
  test("offers only swaps that add OVR, and knows the form of the reserve", () => {
    let offered = 0
    for (const run of runs) {
      for (const { state } of steps(run)) {
        if (state.phase !== "between") continue
        const { swaps } = legal(state, catalog)
        const offers = swapOffers(state.slots, swaps)

        expect(offers.map(({ role }) => role)).toEqual(swaps.filter(({ gain10 }) => gain10 > 0).map(({ role }) => role))
        for (const { inId, outId } of offers) {
          expect(inId).toBe(state.slots.SUB)
          expect(outId).not.toBe(inId)
        }
        if (offers.length === 0) continue
        offered++
        expect(Math.abs(reserveForm(state, catalog, swaps) ?? 99)).toBeLessThanOrEqual(4)
      }
    }
    expect(offered).toBeGreaterThan(0)
  })

  test("is remembered for one stage and one line-up", () => {
    const [run] = runs
    const state = run && steps(run).find(({ state }) => state.phase === "between")?.state
    if (!state) throw new Error("no checkpoint in the run")

    expect(checkpointKey(state)).toBe(checkpointKey({ ...state }))
    expect(checkpointKey(state)).not.toBe(checkpointKey({ ...state, stage: "w9" }))
    expect(checkpointKey(state)).not.toBe(checkpointKey({ ...state, slots: { ...state.slots, SUB: null } }))
  })
})

describe("the mid-season change", () => {
  test("shows for every slot the OVR and the Hard budget the engine gives after it", () => {
    let seen = 0
    for (let i = 0; i < 60 && seen < 2; i++) {
      const run = randomRun("hard", `mid-${i}`, catalog)
      const at = run.actions.findIndex((action) => action.t === "midPick")
      if (at < 0) continue
      seen++
      const state = replay(run.config, run.actions.slice(0, at), catalog)
      const option = legal(state, catalog).options.find(({ slots }) => slots.length > 0)
      if (!option) throw new Error("no option")

      const choices = replaceChoices(state, catalog, option)

      expect(choices.map(({ slot }) => slot)).toEqual(option.slots.map(({ slot }) => slot))
      for (const { slot, outId, budget } of choices) {
        const after = reduce(state, { t: "midPick", playerId: option.playerId, slot }, catalog)
        expect(outId).toBe(state.slots[slot])
        expect(budget).toBe(legal(after, catalog).budget)
      }
    }
    expect(seen).toBe(2)
  })
})

describe("where the season screen sends the player", () => {
  const [run] = runs
  if (!run) throw new Error("no run")
  const at = (phase: RunState["phase"], mode = run.state.config.mode) =>
    seasonRedirect({ status: "ready", state: { ...run.state, phase, config: { ...run.state.config, mode } } })

  test("keeps a started season and sends a draft back to its screen", () => {
    expect([at("between"), at("midOffer"), at("midPick"), at("done")]).toEqual([null, null, null, null])
    expect([at("pick"), at("ready"), at("ready", "practice"), at("build")]).toEqual([
      "/draft",
      "/draft",
      "/latihan",
      "/latihan",
    ])
  })

  test("goes home without a usable run and waits while loading", () => {
    expect(seasonRedirect({ status: "none", state: null })).toBe("/")
    expect(seasonRedirect({ status: "blocked", state: null })).toBe("/")
    expect(seasonRedirect({ status: "loading", state: null })).toBeNull()
  })
})
