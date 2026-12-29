import type { Catalog, RunState } from "@moonrise/engine"
import { ArrowLeft } from "lucide-react"
import { season as copy } from "../copy/id/season.ts"

export function SeasonHeader({ title, state, catalog }: { title: string; state: RunState; catalog: Catalog }) {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  const league = catalog.leagues.find(({ id }) => id === season?.leagueId)
  return (
    <header className="musim__head">
      <a className="musim__back" href="#/" aria-label={copy.home}>
        <ArrowLeft aria-hidden size={24} />
      </a>
      <div className="musim__title">
        <h1>{title}</h1>
        <p>{season && league && copy.context(league.name, season.number, state.config.mode)}</p>
      </div>
    </header>
  )
}
