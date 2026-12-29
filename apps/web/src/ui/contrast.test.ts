import { readFileSync } from "node:fs"
import { describe, expect, test } from "vitest"

const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8")

function token(name: string): string {
  const value = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`))?.[1]
  if (!value) throw new Error(`missing color token --${name}`)
  return value
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(first: string, second: string): number {
  const [low = 0, high = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

const surfaces = ["ink", "surface", "raised"]
const texts = ["text", "muted", "you", "opponent", "up", "down"]

describe("color tokens", () => {
  test.each(texts.flatMap((text) => surfaces.map((surface) => [text, surface] as const)))(
    "%s text on %s reaches 4.5",
    (text, surface) => {
      expect(contrast(token(text), token(surface))).toBeGreaterThanOrEqual(4.5)
    },
  )

  test("text on the primary button reaches 4.5", () => {
    expect(contrast(token("on-you"), token("you"))).toBeGreaterThanOrEqual(4.5)
  })

  test.each(surfaces)("the control border reaches 3 against %s", (surface) => {
    expect(contrast(token("control"), token(surface))).toBeGreaterThanOrEqual(3)
  })
})
