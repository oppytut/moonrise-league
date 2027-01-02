import { ROLES } from "@moonrise/engine"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"
import { PlayerAvatar } from "./player-avatar.tsx"
import { RoleGlyph } from "./role-glyph.tsx"
import { TeamCrest } from "./team-crest.tsx"

// The draft is scanned for numbers that could be a hidden rating, attributes included. Art shown there must hold none.
const RATING = /(?<![\p{L}\d])[6-9]\d(?![\p{L}\d])/u

test("the art of the draft holds no number that looks like a rating", () => {
  const art = [
    ...ROLES.map((roleId) => createElement(RoleGlyph, { roleId })),
    ...Array.from({ length: 200 }, (_, i) => createElement(PlayerAvatar, { name: `Pemain${i}`, accent: "MID" })),
    ...Array.from({ length: 200 }, (_, i) => createElement(TeamCrest, { short: `T${i}`, tone: "neutral" })),
    createElement(TeamCrest, { short: "TARI", tone: "you" }),
  ]
  for (const html of art.map((element) => renderToStaticMarkup(element))) expect(html).not.toMatch(RATING)
})
