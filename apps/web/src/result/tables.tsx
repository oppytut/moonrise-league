import { compareMvps, PLAYOFF_TEAMS, type PlayerStat } from "@moonrise/engine"
import { Fragment } from "react"
import { aheadReason, playerName, teamName } from "../broadcast/model.ts"
import { broadcastCopy } from "../copy/id/broadcast.ts"
import { result as copy } from "../copy/id/result.ts"
import { ui } from "../copy/id/ui.ts"
import { accentStyle } from "../ui/player-row.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { MvpBadge } from "../ui/verdict-badge.tsx"
import { RankMark, SideCrest } from "./marks.tsx"
import type { SeasonReport } from "./model.ts"

const LEADERS = 5

export function StandingsPanel({ report }: { report: SeasonReport }) {
  const { table, names } = report
  return (
    <>
      <table className="sheet-table">
        <caption className="visually-hidden">{copy.table.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{copy.table.rank}</th>
            <th scope="col" className="sheet-table__name">
              {copy.table.team}
            </th>
            <th scope="col" title={copy.table.recordLong}>
              {copy.table.record}
            </th>
            <th scope="col">{copy.table.diff}</th>
          </tr>
        </thead>
        <tbody>
          {table.map(({ teamId, won, lost, gameDiff }, i) => {
            const reason = aheadReason(table, i)
            return (
              <Fragment key={teamId}>
                <tr data-mine={teamId === "me" || undefined}>
                  <td className="num">{i < PLAYOFF_TEAMS ? <RankMark rank={i + 1} /> : i + 1}</td>
                  <th scope="row" className="sheet-table__name">
                    <span className="sheet-table__team">
                      <SideCrest names={names} teamId={teamId} />
                      <span>
                        {teamName(names, teamId).name}
                        {reason && <span className="sheet-table__reason">{broadcastCopy.ahead(reason)}</span>}
                      </span>
                    </span>
                  </th>
                  <td>{copy.history.score(won, lost)}</td>
                  <td>{gameDiff === 0 ? 0 : ui.signed(gameDiff)}</td>
                </tr>
                {i === PLAYOFF_TEAMS - 1 && table.length > PLAYOFF_TEAMS && (
                  <tr className="sheet-table__cut">
                    <td colSpan={4}>{copy.table.cut}</td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
      <p className="report__note">{copy.table.note}</p>
    </>
  )
}

export function StatsPanel({ report }: { report: SeasonReport }) {
  const mine = report.stats.filter(({ teamId }) => teamId === "me").sort(compareMvps)
  const leaders = [...report.stats].sort(compareMvps).slice(0, LEADERS)
  return (
    <>
      <StatTable title={copy.stats.mine} rows={mine} report={report} />
      <StatTable title={copy.stats.leaders} rows={leaders} report={report} showTeam />
      <p className="report__note">{copy.stats.note}</p>
    </>
  )
}

interface StatTableProps {
  readonly title: string
  readonly rows: readonly PlayerStat[]
  readonly report: SeasonReport
  readonly showTeam?: boolean
}

function StatTable({ title, rows, report: { names }, showTeam = false }: StatTableProps) {
  return (
    <table className="sheet-table">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col" className="sheet-table__name">
            {copy.stats.player}
          </th>
          <th scope="col">{copy.stats.games}</th>
          <th scope="col">{copy.stats.kda}</th>
          <th scope="col">{copy.stats.mvp}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ teamId, playerId, role, games, kills, deaths, assists, mvps }, i) => (
          <tr
            key={`${teamId}/${playerId}`}
            data-mine={(showTeam && teamId === "me") || undefined}
            style={accentStyle(role)}
          >
            <th scope="row" className="sheet-table__name">
              <RoleGlyph roleId={role} size={16} label={ui.slotName[role]} />
              {playerName(names, playerId)}
              {i === 0 && mvps > 0 && <MvpBadge size={20} />}
              {showTeam && <span className="sheet-table__reason">{teamName(names, teamId).name}</span>}
            </th>
            <td>{games}</td>
            <td>
              {kills}/{deaths}/{assists}
            </td>
            <td className="num">{mvps}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
