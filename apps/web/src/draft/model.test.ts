import type { OvrPart, PlayerOption, Role, RunState } from "@moonrise/engine"
import { describe, expect, it } from "vitest"
import { ovrText } from "../format.ts"
import { redirectFor, sortOptions, summarizeOvr, tapSlot } from "./model.ts"
import { flickerCodes } from "./spin.ts"

const option = (playerId: string, slots: readonly Role[], blocked: PlayerOption["blocked"] = null): PlayerOption => ({
  playerId,
  slots: slots.map((slot) => ({ slot, penalty: 0 })),
  blocked,
  rating: null,
  price: null,
  label: null,
})

const reading = (phase: RunState["phase"], mode: RunState["config"]["mode"] = "normal") => ({
  status: "ready" as const,
  state: {
    phase,
    config: { mode, draftSeed: "a", seasonSeed: "b", engineVersion: "1", catalogVersion: "1" },
  } as RunState,
})

describe("redirectFor", () => {
  it("keeps the player on the draft when the run is drafting", () => {
    for (const phase of ["spin", "pick", "coachSpin", "coachTake", "ready"] as const)
      expect(redirectFor(reading(phase))).toBeNull()
  })

  it("sends a started season to the season screen", () => {
    for (const phase of ["between", "midOffer", "midPick", "done"] as const)
      expect(redirectFor(reading(phase))).toBe("/musim")
  })

  it("sends a practice run to practice until it has started", () => {
    expect(redirectFor(reading("build", "practice"))).toBe("/latihan")
    expect(redirectFor(reading("done", "practice"))).toBe("/musim")
  })

  it("sends a missing or unplayable run home and waits while loading", () => {
    expect(redirectFor({ status: "none", state: null })).toBe("/")
    expect(redirectFor({ status: "blocked", state: null })).toBe("/")
    expect(redirectFor({ status: "loading", state: null })).toBeNull()
    expect(redirectFor({ status: "failed", state: null })).toBeNull()
  })
})

describe("sortOptions", () => {
  const roles: Record<string, Role> = { taken: "EXP", open: "MID", blocked: "JGL" }
  const sorted = sortOptions(
    [option("blocked", [], "budget"), option("taken", ["MID"]), option("open", ["MID", "JGL"])],
    (id) => roles[id] ?? "EXP",
  )

  it("puts an open own role first and a blocked player last", () => {
    expect(sorted.map(({ playerId }) => playerId)).toEqual(["open", "taken", "blocked"])
  })
})

describe("tapSlot", () => {
  it("fills the own role when it is open and asks otherwise", () => {
    expect(tapSlot(option("a", ["EXP", "MID"]), "MID")).toBe("MID")
    expect(tapSlot(option("a", ["EXP"]), "MID")).toBeNull()
  })
})

describe("summarizeOvr", () => {
  const ids = ["a", "b", "c", "d", "e"]
  const player = (playerId: string, rating: number): OvrPart => ({ kind: "player", playerId, value10: 2 * rating })
  const chemistry: OvrPart = { kind: "chemistry", playerId: null, value10: 15 }

  it("splits five starters into average, chemistry and total", () => {
    const parts = [...ids.map((id) => player(id, 80)), { kind: "penalty", playerId: "a", value10: -20 } as const]
    const summary = summarizeOvr([...parts, chemistry], ids)
    expect(summary.average10).toBe(780)
    expect(summary.total10).toBe(795)
    expect(summary.chemistryPoints).toBe(3)
    expect(summary.starters[0]).toEqual({ playerId: "a", rating: 80, penalty: -10, cap: 0 })
  })

  it("gives no total while starters are missing", () => {
    expect(summarizeOvr([player("a", 90), chemistry], ["a"]).total10).toBeNull()
  })

  it("gives no rating or total while ratings are hidden", () => {
    const summary = summarizeOvr([chemistry], ids)
    expect(summary.total10).toBeNull()
    expect(summary.starters.every(({ rating }) => rating === null)).toBe(true)
  })
})

describe("tenths of OVR", () => {
  it("writes tenths with a decimal comma", () => {
    expect(ovrText(820)).toBe("82,0")
    expect(ovrText(795)).toBe("79,5")
  })
})

describe("flickerCodes", () => {
  it("never flashes the result and shows each code once", () => {
    expect(flickerCodes(["AAA", "BBB", "AAA", "CCC"], "BBB")).toEqual(["AAA", "CCC"])
  })
})
