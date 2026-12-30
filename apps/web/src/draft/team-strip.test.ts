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

function cardOf(role: Role, player: PlayerEntry | undefined): string {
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
  return renderToStaticMarkup(createElement(TeamStrip, { state, catalog, ratingsVisible: true }))
}

describe("the role penalty on a team card", () => {
  const wrongRole = players.find((player) => player.role !== "EXP" && !player.alt.includes("EXP"))
  const sideRole = players.find((player) => player.alt.length > 0)

  test("shows ten points for a role the player does not have", () => {
    expect(cardOf("EXP", wrongRole)).toContain("Penalti \u221210")
  })

  test("shows one point for a second role", () => {
    const html = cardOf(sideRole?.alt[0] ?? "EXP", sideRole)

    expect(html).toContain("Penalti \u22121")
    expect(html).not.toContain("Penalti \u221210")
  })

  test("shows nothing for the own role", () => {
    const player = players[0]
    expect(cardOf(player?.role ?? "EXP", player)).not.toContain("Penalti")
  })
})
