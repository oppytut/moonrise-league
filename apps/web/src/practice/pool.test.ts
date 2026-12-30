import { readFileSync } from "node:fs"
import { type Catalog, leagueTeams, type PlayerOption } from "@moonrise/engine"
import { describe, expect, it } from "vitest"
import { practice } from "../copy/id/practice.ts"
import { signed10 } from "../format.ts"
import {
  availability,
  buildPool,
  fold,
  matches,
  type PlayerFilter,
  presetRole,
  searchCards,
  searchPlayers,
} from "./pool.ts"
import { hiddenOvr } from "./summary.ts"

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)
const pool = buildPool(catalog, practice.season)
const everything: PlayerFilter = { query: "", seasonId: null, role: null }
const players = leagueTeams(catalog).flatMap((team) => team.players)
const [first] = pool.players
if (!first) throw new Error("the catalog has no player")

describe("player search", () => {
  it("holds every league player once, the newest season first", () => {
    expect(pool.players.map(({ player }) => player.id).sort()).toEqual(players.map(({ id }) => id).sort())
    expect(first.season.number).toBe(Math.max(...catalog.seasons.map(({ number }) => number)))
  })

  it("ignores case and accents in the query and in the text", () => {
    expect(fold("ÁRÉ Ñ")).toBe("are n")
    const name = first.player.name
    const accented = name.toUpperCase().replace(/A/g, "Á").replace(/I/g, "Ï")
    expect(searchPlayers(pool.players, { ...everything, query: accented })).toEqual(
      searchPlayers(pool.players, { ...everything, query: name.toLowerCase() }),
    )
    expect(searchPlayers(pool.players, { ...everything, query: accented })).toContain(first)
    expect(matches(fold("Zoë Rúa"), "zoe RUA")).toBe(true)
  })

  it("finds players by team name, team short name and season together", () => {
    const { team, season } = first
    for (const query of [`${team.name} musim ${season.number}`, `musim ${season.number} ${team.short}`]) {
      const found = searchPlayers(pool.players, { ...everything, query })
      expect(found.map(({ player }) => player.id)).toEqual(team.players.map(({ id }) => id))
    }
  })

  it("reads a number as a whole word", () => {
    expect(matches("musim 10", "musim 1")).toBe(false)
    expect(matches("musim 1", "musim 1")).toBe(true)
  })

  it("filters by season and by the own or alternative role", () => {
    const role = first.player.role
    const found = searchPlayers(pool.players, { query: "", seasonId: first.season.id, role })
    const ids = leagueTeams(catalog)
      .filter((team) => first.season.teamIds.includes(team.id))
      .flatMap((team) => team.players)
      .filter((player) => player.role === role || player.alt.includes(role))
      .map(({ id }) => id)
    expect(found.map(({ player }) => player.id)).toEqual(ids)
  })

  it("returns nothing for a query that matches nobody", () => {
    expect(searchPlayers(pool.players, { ...everything, query: "zzzzqq" })).toEqual([])
    expect(searchCards(pool.coaches, { query: "zzzzqq", seasonId: null })).toEqual([])
  })

  it("presets the role of the slot and shows every role for the reserve", () => {
    expect(presetRole("MID")).toBe("MID")
    expect(presetRole("SUB")).toBeNull()
  })
})

describe("availability", () => {
  const option = (slots: PlayerOption["slots"]): PlayerOption => ({
    playerId: "p",
    slots,
    blocked: null,
    rating: null,
    price: null,
    label: null,
  })

  it("lets an option into the slots that legal() lists, with their penalty", () => {
    expect(availability(option([{ slot: "MID", penalty: -10 }]), "MID")).toEqual({ free: true, penalty: -10 })
  })

  it("names the slot that already holds the person", () => {
    expect(availability(option([{ slot: "EXP", penalty: 0 }]), "MID")).toEqual({ free: false, takenBy: "EXP" })
  })

  it("is not free without an option", () => {
    expect(availability(undefined, "MID")).toEqual({ free: false, takenBy: null })
  })
})

describe("hidden OVR", () => {
  it("groups chemistry and penalties", () => {
    const summary = hiddenOvr([
      { kind: "penalty", playerId: "a", value10: -2 },
      { kind: "penalty", playerId: "b", value10: -20 },
      { kind: "chemistry", playerId: null, value10: 15 },
    ])
    expect(summary).toMatchObject({ chemistry10: 15, penalty10: -22 })
    expect(summary.penalties.map(({ playerId }) => playerId)).toEqual(["a", "b"])
  })

  it("writes tenths with a comma and a real minus sign", () => {
    expect([signed10(0), signed10(15), signed10(-22)]).toEqual(["0,0", "+1,5", "\u22122,2"])
  })
})
