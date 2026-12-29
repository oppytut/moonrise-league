import { type Catalog, drawnTeamId, findTeam, type RunState } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"
import { SLOTS, seasonName } from "./team.ts"
import { MoonOrbit } from "./wheel.tsx"

export interface IdlePanelProps {
  readonly state: RunState
  readonly catalog: Catalog
  readonly onSpin: () => void
}

export function IdlePanel({ state, catalog, onSpin }: IdlePanelProps) {
  const coach = state.phase === "coachSpin"
  const open = SLOTS.filter((slot) => state.slots[slot] === null).length
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  const proposed = season && drawnTeamId(state.config.draftSeed, season) === state.replacedTeamId
  const replaced = (proposed ? draft.spin.proposed : draft.spin.chosen)(
    findTeam(catalog, state.replacedTeamId).name,
    seasonName(catalog, state.seasonId),
  )
  const first = open === SLOTS.length

  return (
    <div className="panel idle">
      {/* The keyboard spins with the button in the action bar. */}
      <button type="button" className="idle__moon" tabIndex={-1} aria-hidden="true" onClick={onSpin}>
        <MoonOrbit />
      </button>
      <div className="idle__text">
        <p className="idle__lead">{coach ? draft.spin.coach : first ? draft.spin.first : draft.spin.next(open)}</p>
        {first && (
          <p className="idle__note">
            {replaced} {draft.spin.changeHint}
          </p>
        )}
      </div>
    </div>
  )
}
