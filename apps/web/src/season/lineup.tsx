import {
  type Catalog,
  findPlayer,
  findTeam,
  type OvrPart,
  type PlayerEntry,
  penalty,
  price,
  type RunState,
  type Slot,
} from "@moonrise/engine"
import type { ReactNode } from "react"
import { coachSkills } from "../copy/id/coach.ts"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { SLOTS } from "../draft/team.ts"
import { accentStyle, PlayerFace } from "../ui/player-row.tsx"
import { SlotGlyph } from "../ui/slot-glyph.tsx"
import { formOf } from "./model.ts"
import { Score } from "./score.tsx"

export interface LineupProps {
  readonly state: RunState
  readonly catalog: Catalog
  /** OVR parts of the next stage; empty when "me" has no match in it. */
  readonly parts: readonly OvrPart[]
  readonly reserveForm: number | null
  readonly arePricesShown?: boolean | undefined
  /** The action about this line-up. It stands above the players, where the bar at the bottom never covers it. */
  readonly children?: ReactNode | undefined
}

export function Lineup({ state, catalog, parts, reserveForm, arePricesShown = false, children }: LineupProps) {
  const hasForm = parts.length > 0
  const coach = catalog.teams.find((team) => team.coach.id === state.coachId)?.coach
  return (
    <section className="musim-lineup" aria-label={copy.lineup.title}>
      {children && <div className="musim-lineup__action">{children}</div>}
      <ul>
        {SLOTS.map((slot) => {
          const playerId = state.slots[slot]
          if (playerId === null) return null
          const player = findPlayer(catalog, playerId)
          const form = slot === "SUB" ? (reserveForm ?? 0) : formOf(parts, playerId)
          return (
            <li key={slot} data-slot={slot}>
              <LineupRow
                slot={slot}
                player={player}
                team={findTeam(catalog, player.teamId)}
                form={form}
                isPriceShown={arePricesShown}
              />
            </li>
          )
        })}
      </ul>
      <div className="musim-lineup__notes">
        {coach && (
          <p className="musim-lineup__coach" style={accentStyle("COACH")}>
            <SlotGlyph slot="COACH" />
            <PlayerFace name={coach.name} accent="COACH" size={26} />
            <span>
              {copy.lineup.coach(coach.name, coach.skill ? coachSkills[coach.skill].name : copy.lineup.noSkill)}
            </span>
          </p>
        )}
        <p>{hasForm ? copy.lineup.form : copy.lineup.noForm}</p>
        {hasForm && reserveForm === null && <p>{copy.lineup.reserveLater}</p>}
      </div>
    </section>
  )
}

interface LineupRowProps {
  readonly slot: Slot
  readonly player: PlayerEntry
  readonly team: Catalog["teams"][number]
  readonly form: number
  readonly isPriceShown: boolean
}

/** The player row of the kit, led by the slot instead of the role: the reserve has a slot of its own. */
function LineupRow({ slot, player, team, form, isPriceShown }: LineupRowProps) {
  const lost = penalty(player, slot)
  return (
    <div className="player-row">
      <span className="player-row__grid" data-face style={accentStyle(slot)}>
        <span className="player-row__role">
          <SlotGlyph slot={slot} />
          <span className="dense">{ui.slotShort[slot]}</span>
        </span>
        <PlayerFace name={player.name} accent={slot} team={team.short} />
        <span className="player-row__main">
          <span className="player-row__name">{player.name}</span>
          <span className="player-row__meta">
            <span>{slot === "SUB" ? copy.lineup.reserve(ui.slotName[player.role]) : ui.slotName[slot]}</span>
            <span className="visually-hidden">{copy.from(team.name)}</span>
            {lost !== 0 && <span className="player-row__penalty">{ui.penalty(lost)}</span>}
          </span>
        </span>
        <span className="player-row__stat">
          <span className="player-row__score">
            <Score rating={player.rating} form={form} />
          </span>
          {isPriceShown && <span className="player-row__sub">{ui.price(price(player.rating))}</span>}
        </span>
      </span>
    </div>
  )
}
