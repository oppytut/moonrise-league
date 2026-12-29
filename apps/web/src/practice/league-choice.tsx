import { type Catalog, drawnTeamId, findTeam, type RunState } from "@moonrise/engine"
import { useId } from "react"
import { practice } from "../copy/id/practice.ts"
import { Pill } from "../ui/pill.tsx"
import type { Pool } from "./pool.ts"

export interface LeagueChoiceProps {
  catalog: Catalog
  seasons: Pool["seasons"]
  state: RunState
  disabled: boolean
  onChoose: (seasonId: string, teamId: string) => void
}

export function LeagueChoice({ catalog, seasons, state, disabled, onChoose }: LeagueChoiceProps) {
  const id = useId()
  const current = catalog.seasons.find((season) => season.id === state.seasonId)

  const chooseSeason = (seasonId: string) => {
    const season = catalog.seasons.find((entry) => entry.id === seasonId)
    if (season && seasonId !== state.seasonId) onChoose(seasonId, drawnTeamId(state.config.draftSeed, season))
  }

  return (
    <section className="practice-league" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{practice.league}</h2>
      <fieldset className="practice-league__seasons">
        <legend>{practice.leagueSeason}</legend>
        {[...seasons].reverse().map((season) => (
          <Pill
            key={season.id}
            selected={season.id === state.seasonId}
            disabled={disabled}
            onSelect={() => chooseSeason(season.id)}
          >
            {season.name}
          </Pill>
        ))}
      </fieldset>
      <label className="picker__field">
        <span>{practice.replaced}</span>
        <select
          value={state.replacedTeamId}
          disabled={disabled}
          aria-describedby={`${id}-hint`}
          onChange={(event) => onChoose(state.seasonId, event.target.value)}
        >
          {current?.teamIds.map((teamId) => (
            <option key={teamId} value={teamId}>
              {findTeam(catalog, teamId).name}
            </option>
          ))}
        </select>
      </label>
      <p id={`${id}-hint`} className="practice-league__hint">
        {practice.replacedHint}
      </p>
    </section>
  )
}
