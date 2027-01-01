import { ROLES } from "@moonrise/engine"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"
import { SlotGlyph } from "./slot-glyph.tsx"

const markup = (slot: Parameters<typeof SlotGlyph>[0]["slot"]) =>
  renderToStaticMarkup(createElement(SlotGlyph, { slot }))

describe("the icon of a slot", () => {
  test.each(ROLES)("%s uses the icon of its role", (role) => {
    expect(markup(role)).toContain(`data-glyph="${role}"`)
  })

  test("the reserve and the coach have icons of their own, never one of a role", () => {
    expect(markup("SUB")).toContain("lucide-armchair")
    expect(markup("COACH")).toContain("lucide-clipboard-list")
    expect(markup("SUB") + markup("COACH")).not.toContain("data-glyph")
  })
})
