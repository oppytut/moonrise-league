import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"
import { crestMonogram, crestVariant, TeamCrest, type TeamCrestProps } from "./team-crest.tsx"

const catalog: { teams: { short: string }[] } = JSON.parse(
  readFileSync(new URL("../../../../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)
const shorts = [...new Set(catalog.teams.map(({ short }) => short))]
const markup = (props: TeamCrestProps) => renderToStaticMarkup(createElement(TeamCrest, props))

describe("the crest of a team", () => {
  test("the same code always gives the same crest", () => {
    expect(markup({ short: "AKS", tone: "neutral" })).toBe(markup({ short: "AKS", tone: "neutral" }))
    expect(crestVariant("AKS")).toEqual(crestVariant("AKS"))
  })

  test("no two clubs of the sample data share an outline and a color", () => {
    expect(shorts).toHaveLength(17)
    const looks = shorts.map(crestVariant).map(({ shape, accent }) => `${shape}-${accent}`)
    expect(new Set(looks).size).toBe(shorts.length)
  })

  test("many codes use every outline, pattern and color", () => {
    const variants = Array.from({ length: 500 }, (_, i) => crestVariant(`T${i}`))
    expect(new Set(variants.map(({ shape }) => shape)).size).toBe(4)
    expect(new Set(variants.map(({ pattern }) => pattern)).size).toBe(4)
    expect(new Set(variants.map(({ accent }) => accent)).size).toBe(6)
  })

  test("a seed picks the design and leaves the letters alone", () => {
    const seeded = markup({ short: "AKS", seed: "BKJ", tone: "neutral" })
    expect(seeded).toContain('data-monogram="AKS"')
    expect(seeded).toContain(`data-accent="${crestVariant("BKJ").accent}"`)
  })

  test.each([
    ["ab", "AB"],
    ["AKS", "AKS"],
    ["Tari!", "TARI"],
    ["Penguji", "PENG"],
    ["\u{1F319}", "?"],
    ["", "?"],
  ])("the letters of %j are %s", (short, letters) => {
    expect(crestMonogram(short)).toBe(letters)
  })

  test("it is hidden from assistive technology and adds no text to the page", () => {
    for (const tone of ["you", "opponent", "neutral"] as const) {
      const html = markup({ short: "AKS", tone })
      expect(html).toMatch(/^<span[^>]* aria-hidden="true"/)
      expect(html.replaceAll(/<[^>]*>/g, "")).toBe("")
    }
  })

  test("my crest is the full moon whatever the name", () => {
    const html = markup({ short: "TARI", tone: "you" })
    expect(html).toContain("team-crest__moon")
    expect(html).not.toContain("data-accent")
  })
})
