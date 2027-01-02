import { type Catalog, findPlayer, penalty, type RunState } from "@moonrise/engine"
import { useMemo } from "react"
import { draft } from "../copy/id/draft.ts"
import { SlotCard } from "../ui/slot-card.tsx"
import { SLOTS, strengthLabels } from "./team.ts"

export interface TeamStripProps {
  readonly state: RunState
  readonly catalog: Catalog
  readonly ratingsVisible: boolean
}

export function TeamStrip({ state, catalog, ratingsVisible }: TeamStripProps) {
  const coach = catalog.teams.find(({ coach }) => coach.id === state.coachId)?.coach
  const labels = useMemo(
    () => (ratingsVisible ? null : strengthLabels(state.config, catalog)),
    [ratingsVisible, state.config, catalog],
  )
  return (
    <section className="draft__strip" aria-label={draft.team}>
      {SLOTS.map((slot) => {
        const playerId = state.slots[slot]
        if (playerId === null) return <SlotCard key={slot} slot={slot} name={null} />
        const player = findPlayer(catalog, playerId)
        return (
          <SlotCard
            key={slot}
            slot={slot}
            name={player.name}
            rating={ratingsVisible ? player.rating : null}
            strength={labels?.get(playerId)}
            penalty={penalty(player, slot)}
          />
        )
      })}
      <SlotCard
        slot="COACH"
        name={coach?.name ?? null}
        skill={coach?.skill ? draft.skills[coach.skill].name : undefined}
      />
    </section>
  )
}
