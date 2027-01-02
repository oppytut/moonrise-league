import type { Slot } from "@moonrise/engine"
import { ui } from "../copy/id/ui.ts"
import { PlayerAvatar } from "./player-avatar.tsx"
import { accentStyle, type Strength, TierMedal } from "./player-row.tsx"
import { Rating } from "./rating.tsx"
import { SlotGlyph } from "./slot-glyph.tsx"
import "./slot-card.css"

export interface SlotCardProps {
  slot: Slot | "COACH"
  name: string | null
  rating?: number | null | undefined
  strength?: Strength | null | undefined
  skill?: string | undefined
  penalty?: 0 | -1 | -10 | undefined
}

export function SlotCard({ slot, name, rating, strength, skill, penalty }: SlotCardProps) {
  const filled = name !== null
  return (
    <div className="slot-card" data-filled={filled || undefined} style={accentStyle(slot)}>
      <span className="slot-card__mark">
        <SlotGlyph slot={slot} size={48} />
      </span>
      {filled && <PlayerAvatar name={name} accent={slot} size={20} className="slot-card__face" />}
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
          {strength && <TierMedal strength={strength} />}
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
