import { teamName } from "../broadcast/model.ts"
import { result as copy } from "../copy/id/result.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText } from "../format.ts"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import type { SeasonReport } from "./model.ts"

export function TeamsPanel({ report: { teams, names, eventName } }: { report: SeasonReport }) {
  return (
    <ul className="teams">
      {teams.map(({ teamId, invited, ovr10, league, event, starters }) => (
        <li key={teamId} className="team" data-mine={teamId === "me" || undefined}>
          <div className="team__head">
            <h3>{teamName(names, teamId).name}</h3>
            <span className="team__ovr">
              {copy.teams.ovr} <strong className="num">{ovrText(ovr10)}</strong>
            </span>
          </div>
          <p className="team__places">
            {invited && (
              <>
                <span className="team__tag">{copy.teams.invited}</span>
                {event && " · "}
              </>
            )}
            {[league && copy.teams.league(league), event && copy.teams.event(event, eventName)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <ul className="team__starters">
            {starters.map(({ role, name }) => (
              <li key={role}>
                <RoleGlyph roleId={role} label={ui.slotName[role]} />
                <span>
                  <span className="team__role dense" aria-hidden="true">
                    {ui.slotShort[role]}
                  </span>
                  {name}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
