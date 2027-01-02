import type { PlayerOption, Slot } from "@moonrise/engine"
import { ChevronRight, Plus } from "lucide-react"
import type { ReactNode } from "react"
import { practice } from "../copy/id/practice.ts"
import { ui } from "../copy/id/ui.ts"
import { accentStyle, PlayerFace, TierMedal } from "../ui/player-row.tsx"
import { Rating } from "../ui/rating.tsx"
import { SlotGlyph } from "../ui/slot-glyph.tsx"
import { availability, type CoachCard, type PlayerCard } from "./pool.ts"

const SLOTS: readonly Slot[] = ["EXP", "JGL", "MID", "GOLD", "ROAM", "SUB"]

export type Target = Slot | "COACH"

export interface TeamSlotsProps {
  players: Readonly<Record<Slot, PlayerCard | null>>
  options: ReadonlyMap<string, PlayerOption>
  coach: CoachCard | null
  onOpen: (target: Target) => void
}

export function TeamSlots({ players, options, coach, onOpen }: TeamSlotsProps) {
  const left = SLOTS.filter((slot) => players[slot] === null).length
  return (
    <>
      <ul className="practice-slots">
        {SLOTS.map((slot) => (
          <li key={slot}>
            <PlayerSlot
              slot={slot}
              card={players[slot]}
              option={options.get(players[slot]?.player.id ?? "")}
              onOpen={() => onOpen(slot)}
            />
          </li>
        ))}
        <li className="practice-slots__coach">
          <SlotButton
            target="COACH"
            name={coach?.coach.name ?? null}
            team={coach?.team.short}
            onOpen={() => onOpen("COACH")}
          >
            {coach && (
              <>
                <span className="practice-slot__meta">
                  <span>{`${coach.team.name} \u00b7 ${coach.seasonName}`}</span>
                </span>
                <span className="practice-slot__meta">
                  <span>
                    {coach.coach.skill ? practice.skill(practice.skills[coach.coach.skill].name) : practice.noSkill}
                  </span>
                </span>
              </>
            )}
          </SlotButton>
        </li>
      </ul>
      {left > 0 && (
        <p className="practice-slots__left" role="status">
          {practice.slotsNeeded(left)}
        </p>
      )}
    </>
  )
}

interface PlayerSlotProps {
  slot: Slot
  card: PlayerCard | null
  option: PlayerOption | undefined
  onOpen: () => void
}

function PlayerSlot({ slot, card, option, onOpen }: PlayerSlotProps) {
  const fit = availability(option, slot)
  const penalty = fit.free ? fit.penalty : 0
  return (
    <SlotButton
      target={slot}
      name={card?.player.name ?? null}
      team={card?.team.short}
      onOpen={onOpen}
      stat={
        option && (
          <>
            {option.label && <TierMedal strength={option.label} />}
            <Rating value={option.rating} />
          </>
        )
      }
    >
      {card && (
        <>
          <span className="practice-slot__meta">
            <span>{`${card.team.name} \u00b7 ${card.seasonName}`}</span>
          </span>
          {(slot === "SUB" || penalty !== 0) && (
            <span className="practice-slot__meta">
              {slot === "SUB" && <span>{practice.ownRole(card.player.role)}</span>}
              {penalty !== 0 && <span className="practice-slot__penalty">{ui.penalty(penalty)}</span>}
            </span>
          )}
        </>
      )}
    </SlotButton>
  )
}

interface SlotButtonProps {
  target: Target
  name: string | null
  team: string | undefined
  stat?: ReactNode | undefined
  children: ReactNode
  onOpen: () => void
}

function SlotButton({ target, name, team, stat, children, onOpen }: SlotButtonProps) {
  const filled = name !== null
  return (
    <button
      type="button"
      className="practice-slot"
      data-slot={target}
      data-filled={filled || undefined}
      style={accentStyle(target)}
      onClick={onOpen}
    >
      <span className="practice-slot__mark">
        <SlotGlyph slot={target} size={88} />
      </span>
      <span className="practice-slot__role">
        <SlotGlyph slot={target} />
        <span className="dense" aria-hidden="true">
          {ui.slotShort[target]}
        </span>
        <span className="visually-hidden">{ui.slotName[target]}</span>
      </span>
      {filled && <PlayerFace name={name} accent={target} team={team} size={40} />}
      <span className="practice-slot__main">
        <span className="practice-slot__name">{filled ? name : practice.pickFor(target)}</span>
        {children}
      </span>
      {filled && stat && <span className="practice-slot__stat">{stat}</span>}
      {filled ? (
        <>
          <ChevronRight className="practice-slot__action" aria-hidden size={20} />
          <span className="visually-hidden">{practice.change}</span>
        </>
      ) : (
        <Plus className="practice-slot__action" aria-hidden size={20} />
      )}
    </button>
  )
}
