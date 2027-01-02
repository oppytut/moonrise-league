import { Check } from "lucide-react"
import { useMemo, useState } from "react"
import { practice } from "../copy/id/practice.ts"
import { PlayerFace } from "../ui/player-row.tsx"
import { Results, SearchField, SeasonField } from "./picker-shell.tsx"
import { type Pool, searchCards } from "./pool.ts"

export interface CoachPickerProps {
  pool: Pool
  selectedId: string | null
  onPick: (coachId: string) => void
}

export function CoachPicker({ pool, selectedId, onPick }: CoachPickerProps) {
  const [query, setQuery] = useState("")
  const [seasonId, setSeasonId] = useState<string | null>(null)
  const found = useMemo(() => searchCards(pool.coaches, { query, seasonId }), [pool, query, seasonId])
  const reset = () => {
    setQuery("")
    setSeasonId(null)
  }

  return (
    <div className="picker">
      <search className="picker__filters">
        <SearchField value={query} onChange={setQuery} />
        <SeasonField seasons={pool.seasons} value={seasonId} onChange={setSeasonId} />
      </search>
      <p className="picker__note">{practice.picker.anakDidik}</p>
      <Results
        count={practice.picker.coaches(found.length)}
        empty={found.length === 0}
        widen={practice.picker.widenCoaches}
        onReset={reset}
      >
        {found.map(({ coach, team, seasonName }) => (
          <li key={coach.id}>
            <button
              type="button"
              className="coach-row"
              aria-pressed={coach.id === selectedId}
              onClick={() => onPick(coach.id)}
            >
              <PlayerFace name={coach.name} accent="COACH" team={team.short} size={40} />
              <span className="coach-row__main">
                <span className="coach-row__name">{coach.name}</span>
                <span className="coach-row__team">{`${team.name} \u00b7 ${seasonName}`}</span>
                <span className="coach-row__skill">
                  <strong>{coach.skill ? practice.skills[coach.skill].name : practice.noSkill}</strong>
                  {`: ${coach.skill ? practice.skills[coach.skill].effect : practice.noSkillEffect}`}
                </span>
              </span>
              <span className="coach-row__check">
                {coach.id === selectedId && <Check aria-hidden size={20} strokeWidth={3} />}
              </span>
            </button>
          </li>
        ))}
      </Results>
    </div>
  )
}
