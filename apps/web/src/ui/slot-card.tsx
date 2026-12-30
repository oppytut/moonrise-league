import type { Role, Slot } from "@moonrise/engine"
import { Armchair, ClipboardList } from "lucide-react"
import { ui } from "../copy/id/ui.ts"
import { Rating } from "./rating.tsx"
import { RoleGlyph } from "./role-glyph.tsx"
import "./slot-card.css"

export interface SlotCardProps {
  slot: Slot | "COACH"
  name: string | null
  rating?: number | null | undefined
  roleId?: Role | undefined
  skill?: string | undefined
  penalty?: 0 | -1 | -10 | undefined
}

export function SlotCard({ slot, name, rating, roleId, skill, penalty }: SlotCardProps) {
  const filled = name !== null
  return (
    <div className="slot-card" data-filled={filled || undefined}>
      <span className="slot-card__head">
        <SlotIcon slot={slot} roleId={roleId} />
        <span className="slot-card__code dense" aria-hidden="true">
          {ui.slotShort[slot]}
        </span>
        <span className="visually-hidden">{ui.slotName[slot]}</span>
      </span>
      <span className="slot-card__name dense">{filled ? name : ui.empty}</span>
      {filled && (rating !== undefined || skill || penalty) && (
        <span className="slot-card__foot">
          {rating !== undefined && <Rating value={rating} />}
          {penalty ? (
            <span className="slot-card__penalty dense" role="img" aria-label={ui.penalty(penalty)}>
              {ui.signed(penalty)}
            </span>
          ) : null}
          {skill && <span className="slot-card__detail dense">{skill}</span>}
        </span>
      )}
    </div>
  )
}

function SlotIcon({ slot, roleId }: { slot: Slot | "COACH"; roleId: Role | undefined }) {
  if (slot === "COACH") return <ClipboardList aria-hidden size={16} />
  if (slot !== "SUB") return <RoleGlyph roleId={slot} />
  return roleId ? <RoleGlyph roleId={roleId} label={ui.slotName[roleId]} /> : <Armchair aria-hidden size={16} />
}
