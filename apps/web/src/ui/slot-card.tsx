import type { Slot } from "@moonrise/engine"
import { ui } from "../copy/id/ui.ts"
import { Rating } from "./rating.tsx"
import { SlotGlyph } from "./slot-glyph.tsx"
import "./slot-card.css"

export interface SlotCardProps {
  slot: Slot | "COACH"
  name: string | null
  rating?: number | null | undefined
  skill?: string | undefined
  penalty?: 0 | -1 | -10 | undefined
}

export function SlotCard({ slot, name, rating, skill, penalty }: SlotCardProps) {
  const filled = name !== null
  return (
    <div className="slot-card" data-filled={filled || undefined}>
      <span className="slot-card__head">
        <SlotGlyph slot={slot} />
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
