import { teamName } from "../broadcast/model.ts"
import { result as copy } from "../copy/id/result.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText } from "../format.ts"
import { accentStyle, PlayerFace } from "../ui/player-row.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { SideCrest } from "./marks.tsx"
import type { SeasonReport } from "./model.ts"

export function TeamsPanel({ report: { teams, names, eventName } }: { report: SeasonReport }) {
  return (
    <ul className="teams">
      {teams.map(({ teamId, invited, ovr10, league, event, starters }) => (
        <li key={teamId} className="team" data-mine={teamId === "me" || undefined}>
          <div className="team__head">
            <SideCrest names={names} teamId={teamId} size={32} />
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
              <li key={role} style={accentStyle(role)}>
                <PlayerFace name={name} accent={role} size={30} />
                <span className="team__player">
                  <span className="team__role dense">
                    <RoleGlyph roleId={role} size={12} label={ui.slotName[role]} />
                    <span aria-hidden="true">{ui.slotShort[role]}</span>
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
