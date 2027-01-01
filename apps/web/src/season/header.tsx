import type { Catalog, RunState } from "@moonrise/engine"
import { ArrowLeft } from "lucide-react"
import { season as copy } from "../copy/id/season.ts"

export interface SeasonHeaderProps {
  readonly title: string
  readonly state: RunState
  readonly catalog: Catalog
  /** How the season ended for "me", while the other teams still play. */
  readonly status?: string | undefined
}

export function SeasonHeader({ title, state, catalog, status }: SeasonHeaderProps) {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  const league = catalog.leagues.find(({ id }) => id === season?.leagueId)
  return (
    <header className="musim__head">
      <a className="musim__back" href="#/" aria-label={copy.home}>
        <ArrowLeft aria-hidden size={24} />
      </a>
      <div className="musim__title">
        <h1>{title}</h1>
        <p>
          {season && league && copy.context(league.name, season.number, state.config.mode)}
          {status && (
            <>
              {" \u00b7 "}
              <strong>{status}</strong>
            </>
          )}
        </p>
      </div>
    </header>
  )
}
