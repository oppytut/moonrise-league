import type { PlayerOption, Role } from "@moonrise/engine"
import { Ban, Check, ChevronRight } from "lucide-react"
import type { CSSProperties } from "react"
import { ui } from "../copy/id/ui.ts"
import { FormArrow } from "./form-arrow.tsx"
import { type AvatarAccent, PlayerAvatar } from "./player-avatar.tsx"
import { Rating } from "./rating.tsx"
import { RoleGlyph } from "./role-glyph.tsx"
import { TeamCrest } from "./team-crest.tsx"
import "./player-row.css"

export type Strength = NonNullable<PlayerOption["label"]>

/** Gives an element `--accent`, the color of its slot, for the frame, the emblem and the watermark. */
export function accentStyle(slot: AvatarAccent): CSSProperties {
  const style: CSSProperties & Record<`--${string}`, string> = { "--accent": `var(--role-${slot.toLowerCase()})` }
  return style
}

const CHEVRONS: Readonly<Record<Strength, string>> = {
  top: "M8 0 14 4.5V7.5L8 3 2 7.5V4.5ZM8 4.5 14 9V12L8 7.5 2 12V9ZM8 9 14 13.5V16L8 11.8 2 16V13.5Z",
  mid: "M8 2 14 6.5V9.5L8 5 2 9.5V6.5ZM8 7 14 11.5V14.5L8 10 2 14.5V11.5Z",
  base: "M8 4.5 14 9V12L8 7.5 2 12V9Z",
}

/** The strength label as a rank: gold, silver or bronze, with three, two or one chevron. */
export function TierMedal({ strength }: { strength: Strength }) {
  return (
    <span className="tier" data-tier={strength}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={CHEVRONS[strength]} />
      </svg>
      <span className="tier__label">{ui.strength[strength]}</span>
    </span>
  )
}

export interface PlayerFaceProps {
  name: string
  accent: AvatarAccent
  /** The code of the team this entry comes from; its crest then sits on the rim of the medallion. */
  team?: string | undefined
  size?: number | undefined
}

export function PlayerFace({ name, accent, team, size }: PlayerFaceProps) {
  return (
    <span className="player-face" data-team={team !== undefined || undefined}>
      <PlayerAvatar name={name} accent={accent} size={size} />
      {team !== undefined && <TeamCrest short={team} tone="opponent" size={22} className="player-face__team" />}
    </span>
  )
}

export interface PlayerRowProps {
  roleId: Role
  name: string
  /** The code of the team the player comes from, where the rows mix teams. */
  team?: string | undefined
  meta?: string | undefined
  rating: number | null
  strength?: Strength | null | undefined
  price?: number | null | undefined
  penalty?: 0 | -1 | -10 | undefined
  form?: number | undefined
  selected?: boolean | undefined
  disabledReason?: string | undefined
  onPick?: (() => void) | undefined
}

export function PlayerRow(props: PlayerRowProps) {
  const { roleId, name, team, meta, rating, strength, price, penalty, form, selected, disabledReason, onPick } = props
  const disabled = disabledReason !== undefined
  const opens = onPick !== undefined && selected === undefined
  const sub = price != null ? ui.price(price) : strength ? <TierMedal strength={strength} /> : null
  const content = (
    <span className="player-row__grid" data-face style={accentStyle(roleId)}>
      <span className="player-row__role">
        <RoleGlyph roleId={roleId} />
        <span className="dense">{roleId}</span>
      </span>
      <PlayerFace name={name} accent={roleId} team={team} />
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
