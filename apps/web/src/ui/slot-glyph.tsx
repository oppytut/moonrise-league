import type { Slot } from "@moonrise/engine"
import { Armchair, ClipboardList } from "lucide-react"
import { RoleGlyph } from "./role-glyph.tsx"

export interface SlotGlyphProps {
  slot: Slot | "COACH"
  size?: number | undefined
}

export function SlotGlyph({ slot, size = 16 }: SlotGlyphProps) {
  switch (slot) {
    case "SUB":
      return <Armchair aria-hidden size={size} style={{ flex: "none" }} />
    case "COACH":
      return <ClipboardList aria-hidden size={size} style={{ flex: "none" }} />
    default:
      return <RoleGlyph roleId={slot} size={size} />
  }
}
