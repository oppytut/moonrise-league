import type { PlayerOption, Role, Slot } from "@moonrise/engine"
import { Armchair, Check, ClipboardList } from "lucide-react"
import { ui } from "../copy/id/ui.ts"
import { FormArrow } from "./form-arrow.tsx"
import { Rating } from "./rating.tsx"
import { RoleGlyph } from "./role-glyph.tsx"
import "./slot-card.css"

export interface SlotCardProps {
  slot: Slot | "COACH"
  name: string | null
  rating?: number | null | undefined
  roleId?: Role | undefined
  strength?: PlayerOption["label"] | undefined
  skill?: string | undefined
  penalty?: 0 | -1 | -10 | undefined
  form?: number | undefined
  selected?: boolean | undefined
  disabled?: boolean | undefined
  onSelect?: (() => void) | undefined
}

export function SlotCard(props: SlotCardProps) {
  const { slot, name, rating, roleId, strength, skill, penalty, form, selected, disabled, onSelect } = props
  const filled = name !== null
  const detail = strength ? ui.strength[strength] : skill
  const content = (
    <>
      <span className="slot-card__head">
        <SlotIcon slot={slot} roleId={roleId} />
        <span className="slot-card__code dense" aria-hidden="true">
          {ui.slotShort[slot]}
        </span>
        <span className="visually-hidden">{ui.slotName[slot]}</span>
        {selected && <Check className="slot-card__check" aria-hidden size={16} strokeWidth={3} />}
      </span>
      <span className="slot-card__name dense">{filled ? name : ui.empty}</span>
      {filled && (rating !== undefined || detail || penalty) && (
        <span className="slot-card__foot">
          {rating !== undefined && <Rating value={rating} />}
          {form !== undefined && <FormArrow steps={form} />}
          {penalty ? (
            <span className="slot-card__penalty dense" role="img" aria-label={ui.penalty(penalty)}>
              {ui.signed(penalty)}
            </span>
          ) : null}
          {detail && <span className="slot-card__detail dense">{detail}</span>}
        </span>
      )}
    </>
  )
  const shared = { className: "slot-card", "data-filled": filled || undefined }

  if (!onSelect) return <div {...shared}>{content}</div>
  return (
    <button {...shared} type="button" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
      {content}
    </button>
  )
}

function SlotIcon({ slot, roleId }: { slot: Slot | "COACH"; roleId: Role | undefined }) {
  if (slot === "COACH") return <ClipboardList aria-hidden size={16} />
  if (slot !== "SUB") return <RoleGlyph roleId={slot} />
  return roleId ? <RoleGlyph roleId={roleId} label={ui.slotName[roleId]} /> : <Armchair aria-hidden size={16} />
}
