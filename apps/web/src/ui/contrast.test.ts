import { readFileSync } from "node:fs"
import { describe, expect, test } from "vitest"

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")
const css = read("../styles/tokens.css")
const crestCss = read("./team-crest.css")
const avatarCss = read("./player-avatar.css")

function token(name: string): string {
  const value = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`))?.[1]
  if (!value) throw new Error(`missing color token --${name}`)
  return value
}

function linear(hex: string): readonly number[] {
  return [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = linear(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(first: string, second: string): number {
  const [low = 0, high = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

/** What `color-mix(in srgb, first share%, second)` gives. */
function mix(first: string, share: number, second: string): string {
  const channels = [1, 3, 5].map((at) => {
    const [a, b] = [first, second].map((hex) => Number.parseInt(hex.slice(at, at + 2), 16))
    return Math.round(((a ?? 0) * share + (b ?? 0) * (100 - share)) / 100)
  })
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`
}

function oklab(hex: string): readonly [number, number, number] {
  const [r = 0, g = 0, b = 0] = linear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function difference(first: string, second: string): number {
  const [a, b] = [oklab(first), oklab(second)]
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

const surfaces = ["ink", "surface", "raised"]
const texts = ["text", "muted", "you", "opponent", "up", "down"]
const roles = ["role-exp", "role-jgl", "role-mid", "role-gold", "role-roam", "role-sub", "role-coach"]

describe("color tokens", () => {
  test.each([...texts, ...roles].flatMap((text) => surfaces.map((surface) => [text, surface] as const)))(
    "%s text on %s reaches 4.5",
    (text, surface) => {
      expect(contrast(token(text), token(surface))).toBeGreaterThanOrEqual(4.5)
    },
  )

  test.each(["you", "gold-light", "gold-deep"])("text on the primary button reaches 4.5 over its %s stop", (stop) => {
    expect(contrast(token("on-you"), token(stop))).toBeGreaterThanOrEqual(4.5)
  })

  // 0.02 is about the smallest step an eye sees side by side; these colors are seen apart, so they need several steps.
  test.each(["down", "you", "up", "role-gold"])("the opponent is told apart from %s", (other) => {
    expect(difference(token("opponent"), token(other))).toBeGreaterThanOrEqual(0.08)
  })

  test.each(surfaces)("the control border reaches 3 against %s", (surface) => {
    expect(contrast(token("control"), token(surface))).toBeGreaterThanOrEqual(3)
  })

  const accents = [...crestCss.matchAll(/--crest-accent: (#[0-9a-f]{6});/g)].map(([, hex = ""]) => hex)

  test("the letters of a team reach 4.5 on all six crest colors", () => {
    expect(accents).toHaveLength(6)
    for (const accent of accents) expect(contrast(token("text"), accent), accent).toBeGreaterThanOrEqual(4.5)
  })

  test.each(["you", "gold-deep"])("the letters of my team reach 4.5 on the %s of the moon", (gold) => {
    expect(contrast(token("on-you"), token(gold))).toBeGreaterThanOrEqual(4.5)
  })

  const shares = [...avatarCss.matchAll(/color-mix\(in srgb, var\(--avatar-accent\) (\d+)%, var\(--ink\)\)/g)]

  test.each([...roles, "silver"])("initials reach 4.5 on a medallion in %s, over its pattern too", (accent) => {
    expect(shares).toHaveLength(2)
    for (const [, share] of shares) {
      const back = mix(token(accent), Number(share), token("ink"))
      expect(contrast(token("text"), back), back).toBeGreaterThanOrEqual(4.5)
    }
  })

  test.each(["silver", "silver-deep", "bronze", "bronze-deep"])("a rank reaches 4.5 on the %s medal", (metal) => {
    expect(contrast(token("on-you"), token(metal))).toBeGreaterThanOrEqual(4.5)
  })
})
