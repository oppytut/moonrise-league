import { readFileSync } from "node:fs"
import { type Catalog, createRun, digest, ENGINE_VERSION, type PlayerEntry, type Role } from "@moonrise/engine"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"
import { TeamStrip } from "./team-strip.tsx"

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../../../../packages/engine/test/fixtures/catalog.json", import.meta.url), "utf8"),
)
const players: readonly PlayerEntry[] = catalog.teams.flatMap((team) => team.players)

function shownPenalty(role: Role, player: PlayerEntry | undefined, penalty10: number): string {
  if (!player) throw new Error("no such player in the fixture")
  const config = {
    mode: "hard",
    draftSeed: "strip",
    seasonSeed: "strip",
    engineVersion: ENGINE_VERSION,
    catalogVersion: digest(catalog),
  } as const
  const start = createRun(config, catalog)
  const state = { ...start, slots: { ...start.slots, [role]: player.id } }
  const parts = [{ kind: "penalty", playerId: player.id, value10: penalty10 } as const]
  return renderToStaticMarkup(createElement(TeamStrip, { state, catalog, parts, ratingsVisible: true }))
}

describe("the role penalty on a team card", () => {
  const wrongRole = players.find((player) => player.role !== "EXP" && !player.alt.includes("EXP"))
  const sideRole = players.find((player) => player.alt.length > 0)

  test("shows ten points for a role the player does not have", () => {
    expect(shownPenalty("EXP", wrongRole, -20)).toContain("Penalti \u221210")
  })

  test("shows one point for a second role", () => {
    const html = shownPenalty(sideRole?.alt[0] ?? "EXP", sideRole, -2)

    expect(html).toContain("Penalti \u22121")
    expect(html).not.toContain("Penalti \u221210")
  })
})
