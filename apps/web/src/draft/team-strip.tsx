import { type Catalog, findPlayer, type OvrPart, type RunState } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"
import { SlotCard } from "../ui/slot-card.tsx"
import { SLOTS } from "./team.ts"

export interface TeamStripProps {
  readonly state: RunState
  readonly catalog: Catalog
  readonly parts: readonly OvrPart[]
  readonly ratingsVisible: boolean
}

export function TeamStrip({ state, catalog, parts, ratingsVisible }: TeamStripProps) {
  const coach = catalog.teams.find(({ coach }) => coach.id === state.coachId)?.coach
  const penaltyOf = (playerId: string): -1 | -10 | undefined => {
    const part = parts.find((entry) => entry.kind === "penalty" && entry.playerId === playerId)
    if (!part) return undefined
    return part.value10 === -20 ? -10 : -1
  }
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
            roleId={player.role}
            rating={ratingsVisible ? player.rating : null}
            penalty={penaltyOf(playerId)}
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
