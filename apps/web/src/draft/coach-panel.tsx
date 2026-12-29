import { type Catalog, findTeam } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"
import { seasonNumber } from "./team.ts"

export function CoachPanel({ catalog, teamId }: { catalog: Catalog; teamId: string }) {
  const team = findTeam(catalog, teamId)
  const skill = team.coach.skill ? draft.skills[team.coach.skill] : null
  return (
    <div className="panel coach">
      <div className="coach__card">
        <p className="coach__team">{draft.coach.of(team.name, seasonNumber(catalog, team.seasonId))}</p>
        <h2 tabIndex={-1} data-focus>
          {team.coach.name}
        </h2>
        <p className="coach__skill">{skill ? skill.name : draft.coach.noSkill}</p>
        {skill && <p>{skill.effect}</p>}
        <p className="coach__pupils">{draft.coach.pupils}</p>
      </div>
    </div>
  )
}
