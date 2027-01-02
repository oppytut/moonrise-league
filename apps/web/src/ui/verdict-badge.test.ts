import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"
import type { Verdict } from "../result/verdict.ts"
import { MvpBadge, RankBadge, type RankBadgeProps, VerdictBadge } from "./verdict-badge.tsx"

const VERDICTS: readonly Verdict[] = [
  "perfect",
  "winless",
  "double",
  "eventChampion",
  "champion",
  "finalist",
  "playoffs",
  "missed",
]
const rank = (props: RankBadgeProps) => renderToStaticMarkup(createElement(RankBadge, props))

describe("the badges of a result", () => {
  test("every verdict has art of its own", () => {
    const art = VERDICTS.map((verdict) =>
      renderToStaticMarkup(createElement(VerdictBadge, { verdict })).replace(/^<span[^>]*>/, ""),
    )
    expect(new Set(art).size).toBe(VERDICTS.length)
  })

  test("a badge is decoration until it gets a label", () => {
    const plain = renderToStaticMarkup(createElement(MvpBadge))
    expect(plain).toMatch(/^<span[^>]* aria-hidden="true"/)
    const named = renderToStaticMarkup(createElement(MvpBadge, { label: "MVP" }))
    expect(named).toMatch(/^<span[^>]* role="img" aria-label="MVP"/)
    expect(named).not.toMatch(/^<span[^>]* aria-hidden/)
  })

  test.each([
    [1, "podium", "gold"],
    [2, "podium", "silver"],
    [3, "podium", "bronze"],
    [4, "playoff", "steel"],
    [6, "playoff", "steel"],
    [7, "rank", "steel"],
    [16, "rank", "steel"],
  ])("rank %i is a %s badge in %s", (place, name, metal) => {
    expect(rank({ rank: place })).toContain(`data-badge="${name}" data-metal="${metal}"`)
  })

  test("the number of teams is written only where it can be read", () => {
    expect(rank({ rank: 2, of: 16, size: 48 })).toContain('data-total="/16"')
    expect(rank({ rank: 2, of: 16, size: 28 })).not.toContain("data-total")
    expect(rank({ rank: 2, size: 48 })).not.toContain("data-total")
  })
})
