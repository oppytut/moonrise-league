import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"
import { avatarPattern, initials, PlayerAvatar } from "./player-avatar.tsx"

const markup = (name: string) => renderToStaticMarkup(createElement(PlayerAvatar, { name, accent: "JGL" }))

describe("the medallion of a player", () => {
  test.each([
    ["Karcis", "KA"],
    ["Om Baskoro", "OB"],
    ["Blk52", "BL"],
    ["x", "X"],
    ["\u00e9clair", "\u00c9C"],
    ["  Mpok  Yati ", "MY"],
    ["\u2026", "?"],
  ])("the initials of %j are %s", (name, letters) => {
    expect(initials(name)).toBe(letters)
  })

  test("the same name always gives the same medallion, and names differ", () => {
    expect(markup("Karcis")).toBe(markup("Karcis"))
    const looks = Array.from({ length: 300 }, (_, i) => avatarPattern(`Pemain ${i}`))
    expect(new Set(looks.map(({ pattern, turn }) => `${pattern}-${turn}`)).size).toBe(24)
  })

  test("it is hidden from assistive technology and adds no text to the page", () => {
    const html = markup("Karcis")
    expect(html).toMatch(/^<span[^>]* aria-hidden="true"/)
    expect(html).toContain('data-accent="JGL"')
    expect(html.replaceAll(/<[^>]*>/g, "")).toBe("")
  })
})
