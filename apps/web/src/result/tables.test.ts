import { readFileSync } from "node:fs"
import { type Catalog, compareMvps, type PlayerStat, seasonMvp } from "@moonrise/engine"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test, vi } from "vitest"
import { bots, configFor, playRun } from "../../../../packages/engine/balance/bots.ts"
import { seasonReport } from "./model.ts"
import { StatsPanel } from "./tables.tsx"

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

test("the first player of the own table is the season MVP, also when somebody with as many MVPs has more kills", () => {
  const run = playRun(configFor("normal", "tables", catalog), catalog, bots.clue)
  const report = seasonReport(run, run.state, catalog, "Timmu")
  const mvp = seasonMvp(run.state)
  if (!mvp) throw new Error("the season has no MVP")
  const rival = report.stats.find(({ teamId, playerId }) => teamId === "me" && playerId !== mvp.playerId)
  if (!rival) throw new Error("the team has one player only")
  const killer: PlayerStat = { ...rival, mvps: mvp.mvps, kills: mvp.kills + 1, deaths: mvp.deaths + 99 }
  const stats = [killer, ...report.stats.filter((stat) => stat !== rival)]

  const html = renderToStaticMarkup(createElement(StatsPanel, { report: { ...report, stats } }))

  const [first] = [mvp, killer].sort(compareMvps)
  expect(first).toBe(mvp)
  const at = (playerId: string) => html.indexOf(`${report.names.players[playerId]}<`)
  expect(at(mvp.playerId)).toBeGreaterThan(-1)
  expect(at(mvp.playerId)).toBeLessThan(at(killer.playerId))
})
