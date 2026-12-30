import { readFileSync } from "node:fs"
import { type Catalog, digest, findTeam, predictTable, replay, seasonMvp, seasonStats } from "@moonrise/engine"
import { describe, expect, it, vi } from "vitest"
import { bots, configFor, playRun } from "../../../../packages/engine/balance/bots.ts"
import { result as copy } from "../copy/id/result.ts"
import { seasonSummary } from "../run.ts"
import type { HistoryEntry, SeasonSummary } from "../store/records.ts"
import { openEntry, seasonReport } from "./model.ts"
import { verdictOf } from "./verdict.ts"

vi.hoisted(() => {
  vi.stubGlobal("window", {
    localStorage: { getItem: () => null, setItem: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
  })
})

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)
const ready = { status: "ready", catalog, digest: digest(catalog) } as const

const run = playRun(configFor("hard", "model-test", catalog), catalog, bots.sharp, { seasonId: "s3" })
const report = seasonReport(run, run.state, catalog, "Timmu")

const entry: HistoryEntry = {
  v: 1,
  finishedAt: 1,
  config: run.config,
  actions: run.actions,
  name: "Uji",
  summary: seasonSummary(run.state, catalog),
}

const summary = (patch: Partial<SeasonSummary>): SeasonSummary => ({ ...entry.summary, ...patch })

describe("verdictOf", () => {
  it.each([
    [{ won: 16, lost: 0, place: [3, 3] }, "perfect"],
    [{ won: 0, lost: 14, place: [8, 8] }, "winless"],
    [{ won: 9, lost: 5, place: [1, 1], eventPlace: [1, 1] }, "double"],
    [{ won: 9, lost: 5, place: [2, 2], eventPlace: [1, 1] }, "eventChampion"],
    [{ won: 9, lost: 5, place: [1, 1], eventPlace: [3, 3] }, "champion"],
    [{ won: 9, lost: 5, place: [2, 2], eventPlace: [7, 8] }, "finalist"],
    [{ won: 9, lost: 5, place: [5, 6], eventPlace: null }, "playoffs"],
    [{ won: 5, lost: 9, place: [7, 7], eventPlace: null }, "missed"],
  ] as const)("reads %o as %s", (patch, verdict) => {
    expect(verdictOf(summary(patch))).toBe(verdict)
  })
})

describe("copy.span", () => {
  it("joins a shared place with an en dash", () => {
    expect(copy.span([5, 6])).toBe("5\u20136")
    expect(copy.span([4, 4])).toBe("4")
  })
})

describe("seasonReport", () => {
  it("predicts the rank from the team as it stood at the start of the season", () => {
    const start = run.actions.findIndex(({ t }) => t === "start")
    const atStart = predictTable(replay(run.config, run.actions.slice(0, start + 1), catalog), catalog)
    expect(report.predicted).toEqual({ rank: atStart.findIndex(({ teamId }) => teamId === "me") + 1, of: 9 })
  })

  it("lists every series of the player with the score from the player's side", () => {
    const mine = run.state.series.filter(({ teamIds }) => teamIds.includes("me"))
    expect(report.matches.map(({ id }) => id)).toEqual(mine.map(({ id }) => id))
    for (const match of report.matches) expect(match.won).toBe(match.score[0] > match.score[1])
  })

  it("keeps the engine's MVP and statistics", () => {
    expect(report.mvpGames).toBe(seasonMvp(run.state)?.mvps)
    expect(report.stats).toEqual(seasonStats(run.state))
  })

  it("shows the base OVR the engine predicts for every league team", () => {
    const predicted = predictTable(run.state, catalog)
    for (const { teamId, ovr10 } of predicted)
      expect(report.teams.find((team) => team.teamId === teamId)?.ovr10).toBe(ovr10)
  })

  it("names the season a drafted player comes from", () => {
    for (const line of report.roster) {
      const team = catalog.teams.find(({ name, seasonId }) => {
        return name === line.team && catalog.seasons.find(({ id }) => id === seasonId)?.number === line.season
      })
      expect(team && findTeam(catalog, team.id).name).toBe(line.team)
    }
  })
})

describe("openEntry", () => {
  it("replays a season of this catalog", () => {
    const detail = openEntry(entry, ready, "Timmu")
    expect(detail).toMatchObject({ kind: "full", report: { summary: entry.summary } })
  })

  it("keeps only the summary of a season from another catalog", () => {
    const old = { ...entry, config: { ...entry.config, catalogVersion: "00000000" } }
    expect(openEntry(old, ready, "Timmu")).toEqual({ kind: "frozen", reason: "changed" })
  })

  it("keeps only the summary when the replay no longer gives the stored result", () => {
    const other = { ...entry, summary: summary({ digest: "00000000" }) }
    expect(openEntry(other, ready, "Timmu")).toEqual({ kind: "frozen", reason: "changed" })
  })

  it("keeps only the summary when the saved actions are damaged", () => {
    const damaged = { ...entry, actions: [{ t: "play" } as const] }
    expect(openEntry(damaged, ready, "Timmu")).toEqual({ kind: "frozen", reason: "damaged" })
  })
})
