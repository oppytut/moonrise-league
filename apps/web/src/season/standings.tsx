import { ME, PLAYOFF_TEAMS, type Standing } from "@moonrise/engine"
import { Fragment } from "react"
import { aheadReason, type BroadcastNames, teamName } from "../broadcast/model.ts"
import { broadcastCopy } from "../copy/id/broadcast.ts"
import { ui } from "../copy/id/ui.ts"
import { RankBadge } from "../ui/verdict-badge.tsx"
import { SeasonCrest } from "./season-crest.tsx"
import "./standings.css"

export interface SeasonStandingsProps {
  readonly table: readonly Standing[]
  readonly names: BroadcastNames
}

export function SeasonStandings({ table, names }: SeasonStandingsProps) {
  return (
    <>
      <table className="musim-standings">
        <caption className="visually-hidden">{broadcastCopy.tabTable}</caption>
        <thead>
          <tr>
            <th scope="col">{broadcastCopy.rank}</th>
            <th scope="col">{broadcastCopy.team}</th>
            <th scope="col" title={broadcastCopy.recordLong}>
              {broadcastCopy.record}
            </th>
            <th scope="col">{broadcastCopy.gameDiff}</th>
          </tr>
        </thead>
        <tbody>
          {table.map(({ teamId, won, lost, gameDiff }, index) => {
            const reason = aheadReason(table, index)
            return (
              <Fragment key={teamId}>
                <tr data-mine={teamId === ME || undefined}>
                  <td>
                    <span className="visually-hidden">{index + 1}</span>
                    <RankBadge rank={index + 1} size={26} />
                  </td>
                  <th scope="row">
                    <span className="musim-standings__team">
                      <SeasonCrest teamId={teamId} names={names} size={26} />
                      <span>
                        {teamName(names, teamId).name}
                        {teamId === ME && <span className="musim-standings__tag">{broadcastCopy.you}</span>}
                        {reason && <span className="musim-standings__reason">{broadcastCopy.ahead(reason)}</span>}
                      </span>
                    </span>
                  </th>
                  <td>
                    {won}–{lost}
                  </td>
                  <td>{gameDiff === 0 ? 0 : ui.signed(gameDiff)}</td>
                </tr>
                {index === PLAYOFF_TEAMS - 1 && table.length > PLAYOFF_TEAMS && (
                  <tr className="musim-standings__cut">
                    <td colSpan={4}>{broadcastCopy.cutLine}</td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
      <p className="musim-note">{broadcastCopy.recordNote}</p>
    </>
  )
}
