import type { PlayerOption, Role } from "@moonrise/engine"
import { Ban, Check, ChevronRight } from "lucide-react"
import { ui } from "../copy/id/ui.ts"
import { FormArrow } from "./form-arrow.tsx"
import { Rating } from "./rating.tsx"
import { RoleGlyph } from "./role-glyph.tsx"
import "./player-row.css"

export interface PlayerRowProps {
  roleId: Role
  name: string
  meta?: string | undefined
  rating: number | null
  strength?: PlayerOption["label"] | undefined
  price?: number | null | undefined
  penalty?: 0 | -1 | -10 | undefined
  form?: number | undefined
  selected?: boolean | undefined
  disabledReason?: string | undefined
  onPick?: (() => void) | undefined
}

export function PlayerRow(props: PlayerRowProps) {
  const { roleId, name, meta, rating, strength, price, penalty, form, selected, disabledReason, onPick } = props
  const disabled = disabledReason !== undefined
  const opens = onPick !== undefined && selected === undefined
  const sub = price != null ? ui.price(price) : strength ? ui.strength[strength] : null
  const content = (
    <span className="player-row__grid">
      <span className="player-row__role">
        <RoleGlyph roleId={roleId} />
        <span className="dense">{roleId}</span>
      </span>
      <span className="player-row__main">
        <span className="player-row__name">{name}</span>
        {disabled ? (
          <span className="player-row__meta">
            <Ban aria-hidden size="1em" />
            <span>{disabledReason}</span>
          </span>
        ) : (
          Boolean(meta || penalty) && (
            <span className="player-row__meta">
              {meta && <span>{meta}</span>}
              {penalty ? <span className="player-row__penalty">{ui.penalty(penalty)}</span> : null}
            </span>
          )
        )}
      </span>
      {!opens && (
        <span className="player-row__check">{selected && <Check aria-hidden size={20} strokeWidth={3} />}</span>
      )}
      <span className="player-row__stat" data-hidden={rating === null || undefined}>
        <span className="player-row__score">
          {form !== undefined && <FormArrow steps={form} />}
          <Rating value={rating} />
        </span>
        {sub && <span className="player-row__sub">{sub}</span>}
      </span>
      {opens && <span className="player-row__action">{!disabled && <ChevronRight aria-hidden size={20} />}</span>}
    </span>
  )

  if (!onPick) return <div className="player-row">{content}</div>
  return (
    <button type="button" className="player-row" aria-pressed={selected} disabled={disabled} onClick={onPick}>
      {content}
    </button>
  )
}
