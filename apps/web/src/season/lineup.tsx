import { type Catalog, findPlayer, ME, type OvrPart, ovrParts, type RunState } from "@moonrise/engine"
import type { ReactNode } from "react"
import { coachSkills } from "../copy/id/coach.ts"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { SLOTS } from "../draft/team.ts"
import { PlayerRow } from "../ui/player-row.tsx"
import { formOf } from "./model.ts"

export interface LineupProps {
  readonly state: RunState
  readonly catalog: Catalog
  /** OVR parts of the next stage; empty when "me" has no match in it. */
  readonly parts: readonly OvrPart[]
  readonly reserveForm: number | null
  readonly children?: ReactNode | undefined
}

export function Lineup({ state, catalog, parts, reserveForm, children }: LineupProps) {
  const base = ovrParts(state, catalog, ME, null)
  const hasForm = parts.length > 0
  const coach = catalog.teams.find((team) => team.coach.id === state.coachId)?.coach
  const penaltyOf = (playerId: string): -1 | -10 | undefined => {
    const part = base.find((entry) => entry.kind === "penalty" && entry.playerId === playerId)
    if (!part) return undefined
    return part.value10 === -2 ? -1 : -10
  }
  return (
    <section className="musim-lineup" aria-label={copy.lineup.title}>
      <ul>
        {SLOTS.map((slot) => {
          const playerId = state.slots[slot]
          if (playerId === null) return null
          const player = findPlayer(catalog, playerId)
          const isReserve = slot === "SUB"
          // A flat arrow beside a rating reads as a minus sign, so only a change is drawn.
          const form = (isReserve ? (reserveForm ?? 0) : hasForm ? formOf(parts, playerId) : 0) || undefined
          return (
            <li key={slot} data-slot={slot}>
              <PlayerRow
                roleId={isReserve ? player.role : slot}
                name={player.name}
                meta={isReserve ? copy.lineup.reserve : ui.slotName[slot]}
                rating={player.rating}
                penalty={penaltyOf(playerId)}
                form={form}
              />
            </li>
          )
        })}
      </ul>
      <div className="musim-lineup__notes">
        {coach && (
          <p>{copy.lineup.coach(coach.name, coach.skill ? coachSkills[coach.skill].name : copy.lineup.noSkill)}</p>
        )}
        <p>{hasForm ? copy.lineup.form : copy.lineup.noForm}</p>
        {children}
      </div>
    </section>
  )
}
