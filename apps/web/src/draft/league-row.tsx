import { type Catalog, drawnTeamId, findTeam, type SeasonEntry } from "@moonrise/engine"
import { useMemo, useState } from "react"
import { draft } from "../copy/id/draft.ts"
import { ui } from "../copy/id/ui.ts"
import { seasonStrengths } from "../league-strength.ts"
import { Button } from "../ui/button.tsx"
import { Pill } from "../ui/pill.tsx"
import { Sheet } from "../ui/sheet.tsx"
import { TeamCrest } from "../ui/team-crest.tsx"
import { seasonName } from "./team.ts"

export interface LeagueRowProps {
  readonly catalog: Catalog
  readonly draftSeed: string
  readonly seasonId: string
  readonly teamId: string
  readonly disabled: boolean
  readonly onChange: (seasonId: string, teamId: string) => void
}

export function LeagueRow({ catalog, draftSeed, seasonId, teamId, disabled, onChange }: LeagueRowProps) {
  const [open, setOpen] = useState(false)
  const season = catalog.seasons.find(({ id }) => id === seasonId)
  const team = findTeam(catalog, teamId)
  const strengths = useMemo(() => seasonStrengths(catalog), [catalog])
  const currentStrength = strengths[seasonId] ?? "typical"
  // Picking the season that is already chosen must not throw away a team the player chose.
  const chooseSeason = (next: SeasonEntry) => {
    if (next.id !== seasonId) onChange(next.id, drawnTeamId(draftSeed, next))
  }
  const seasonPills = catalog.seasons.map((entry) => (
    <Pill key={entry.id} selected={entry.id === seasonId} disabled={disabled} onSelect={() => chooseSeason(entry)}>
      <span className="visually-hidden">{draft.league.label} </span>
      {entry.number}
    </Pill>
  ))

  return (
    <div className="draft__league">
      <span className="draft__league-label" aria-hidden="true">
        {draft.league.label}
      </span>
      <div className="draft__seasons">{seasonPills}</div>
      <button
        type="button"
        className="draft__replaced"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={draft.league.change(team.short, team.name)}
        onClick={() => setOpen(true)}
      >
        <span>
          <TeamCrest short={team.short} tone="opponent" size={22} />
          {draft.league.replaced(team.short)}
        </span>
      </button>

      <Sheet
        open={open}
        title={draft.league.sheetTitle}
        onClose={() => setOpen(false)}
        footer={
          <Button variant="primary" block onClick={() => setOpen(false)}>
            {draft.league.done}
          </Button>
        }
      >
        <div className="league-sheet">
          <p>{draft.league.note}</p>
          <h3>{draft.league.seasons}</h3>
          <div className="league-sheet__pills">{seasonPills}</div>
          <p className="league-sheet__strength-now" data-testid="league-strength">
            {ui.seasonStrength.sentence[currentStrength]}
          </p>
          <ul className="league-sheet__strength-list" aria-label={ui.seasonStrength.listLabel}>
            {catalog.seasons.map((entry) => (
              <li key={entry.id}>
                <span>
                  {seasonName(catalog, entry.id)}
                  {entry.id === seasonId && <span className="league-sheet__current"> {draft.league.current}</span>}
                </span>
                <strong>{ui.seasonStrength[strengths[entry.id] ?? "typical"]}</strong>
              </li>
            ))}
          </ul>
          <p className="league-sheet__season">{ui.seasonStrength.explain}</p>
          <h3>{draft.league.teams}</h3>
          <p className="league-sheet__season">{seasonName(catalog, seasonId)}</p>
          <div className="league-sheet__pills">
            {season?.teamIds.map((id) => (
              <Pill key={id} selected={id === teamId} disabled={disabled} onSelect={() => onChange(seasonId, id)}>
                <TeamCrest short={findTeam(catalog, id).short} tone="opponent" size={22} />
                {findTeam(catalog, id).name}
                {id === drawnTeamId(draftSeed, season) && (
                  <span className="league-sheet__proposal">{draft.league.proposal}</span>
                )}
              </Pill>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  )
}
