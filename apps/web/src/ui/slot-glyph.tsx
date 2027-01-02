import type { Slot } from "@moonrise/engine"
import { Armchair, ClipboardList } from "lucide-react"
import { RoleGlyph } from "./role-glyph.tsx"

export interface SlotGlyphProps {
  slot: Slot | "COACH"
  size?: number | undefined
}

/** Filled and heavy, so the two icons without a lane weigh as much as the solid emblems of the roles. */
const solid = {
  "aria-hidden": true,
  fill: "currentColor",
  fillOpacity: 0.4,
  strokeWidth: 2.5,
  style: { flex: "none" },
} as const

export function SlotGlyph({ slot, size = 16 }: SlotGlyphProps) {
  switch (slot) {
    case "SUB":
      return <Armchair {...solid} size={size} />
    case "COACH":
      return <ClipboardList {...solid} size={size} />
    default:
      return <RoleGlyph roleId={slot} size={size} />
  }
}
