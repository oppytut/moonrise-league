import { type Catalog, findTeam } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"
import { PlayerFace } from "../ui/player-row.tsx"
import { TeamCrest } from "../ui/team-crest.tsx"
import { seasonNumber } from "./team.ts"

export function CoachPanel({ catalog, teamId }: { catalog: Catalog; teamId: string }) {
  const team = findTeam(catalog, teamId)
  const skill = team.coach.skill ? draft.skills[team.coach.skill] : null
  return (
    <div className="panel coach">
      <div className="coach__card">
        <div className="coach__head">
          <PlayerFace name={team.coach.name} accent="COACH" size={56} />
          <div className="coach__who">
            <p className="coach__team">
              <TeamCrest short={team.short} tone="opponent" size={24} />
              <span>{draft.coach.of(team.name, seasonNumber(catalog, team.seasonId))}</span>
            </p>
            <h2 tabIndex={-1} data-focus>
              {team.coach.name}
            </h2>
          </div>
        </div>
        <p className="coach__skill">{skill ? skill.name : draft.coach.noSkill}</p>
        {skill && <p>{skill.effect}</p>}
        <p className="coach__pupils">{draft.coach.pupils}</p>
      </div>
    </div>
  )
}
