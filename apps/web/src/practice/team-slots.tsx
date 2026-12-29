import type { PlayerOption, Slot } from "@moonrise/engine"
import { Armchair, ChevronRight, ClipboardList, Plus } from "lucide-react"
import type { ReactNode } from "react"
import { practice } from "../copy/id/practice.ts"
import { ui } from "../copy/id/ui.ts"
import { Rating } from "../ui/rating.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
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
  return (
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
          icon={<ClipboardList aria-hidden size={20} />}
          name={coach?.coach.name ?? null}
          onOpen={() => onOpen("COACH")}
        >
          {coach && (
            <>
              <span className="practice-slot__meta">
                <span>{`${coach.team.name} \u00b7 ${coach.seasonName}`}</span>
              </span>
              <span className="practice-slot__meta">
                <span>{coach.coach.skill ? practice.skills[coach.coach.skill].name : practice.noSkill}</span>
              </span>
            </>
          )}
        </SlotButton>
      </li>
    </ul>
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
  const icon = slot === "SUB" ? <Armchair aria-hidden size={20} /> : <RoleGlyph roleId={slot} size={20} />
  return (
    <SlotButton
      target={slot}
      icon={icon}
      name={card?.player.name ?? null}
      onOpen={onOpen}
      stat={
        option && (
          <>
            <Rating value={option.rating} />
            {option.label && <span className="practice-slot__label">{ui.strength[option.label]}</span>}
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
              {slot === "SUB" && <span>{ui.slotName[card.player.role]}</span>}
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
  icon: ReactNode
  name: string | null
  stat?: ReactNode | undefined
  children: ReactNode
  onOpen: () => void
}

function SlotButton({ target, icon, name, stat, children, onOpen }: SlotButtonProps) {
  const filled = name !== null
  return (
    <button
      type="button"
      className="practice-slot"
      data-slot={target}
      data-filled={filled || undefined}
      onClick={onOpen}
    >
      <span className="practice-slot__role">
        {icon}
        <span className="dense" aria-hidden="true">
          {ui.slotShort[target]}
        </span>
        <span className="visually-hidden">{ui.slotName[target]}</span>
      </span>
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
