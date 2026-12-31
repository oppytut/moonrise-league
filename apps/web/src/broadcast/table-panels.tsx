import { PLAYOFF_TEAMS, type SeriesResult, type Standing } from "@moonrise/engine"
import { Fragment } from "react"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { ui } from "../copy/id/ui.ts"
import { type BeforeAfter, type BroadcastNames, teamName } from "./model.ts"
import { seriesScore } from "./progress.ts"

export interface StandingsProps {
  readonly table: BeforeAfter<Standing>
  readonly names: BroadcastNames
  readonly isStageShown: boolean
}

export function Standings({ table, names, isStageShown }: StandingsProps) {
  const rows = isStageShown ? table.after : table.before
  if (rows.length === 0) return <p className="bc-note">{copy.tableEmpty}</p>
  return (
    <>
      <p className="bc-note">{isStageShown ? copy.tableAfter : copy.tableBefore}</p>
      <p className="bc-note">{copy.recordNote}</p>
      <table className="bc-table">
        <caption className="visually-hidden">{copy.tabTable}</caption>
        <thead>
          <tr>
            <th scope="col">{copy.rank}</th>
            <th scope="col" className="bc-table__name">
              {copy.team}
            </th>
            <th scope="col" title={copy.recordLong}>
              {copy.record}
            </th>
            <th scope="col">{copy.gameDiff}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ teamId, won, lost, gameDiff, decidedBy }, i) => {
            const reason = copy.decidedBy(decidedBy)
            return (
              <Fragment key={teamId}>
                <tr data-mine={teamId === "me" || undefined}>
                  <td className="num">{i + 1}</td>
                  <th scope="row" className="bc-table__name">
                    {teamName(names, teamId).name}
                    {teamId === "me" && <span className="bc-tag">{copy.you}</span>}
                    {reason && <span className="bc-table__reason">{copy.ahead(reason)}</span>}
                  </th>
                  <td>
                    {won}–{lost}
                  </td>
                  <td>{gameDiff === 0 ? 0 : ui.signed(gameDiff)}</td>
                </tr>
                {i === PLAYOFF_TEAMS - 1 && rows.length > PLAYOFF_TEAMS && (
                  <tr className="bc-table__cut">
                    <td colSpan={4}>{copy.cutLine}</td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

export function OtherResults({ results, names }: { results: readonly SeriesResult[]; names: BroadcastNames }) {
  if (results.length === 0) return <p className="bc-note">{copy.noResults}</p>
  return (
    <ul className="bc-results">
      {results.map((series) => {
        const score = seriesScore(series, series.games.length)
        return (
          <li key={series.id}>
            {([0, 1] as const).map((side) => (
              <span key={side} className="bc-results__team" data-won={series.winner === side}>
                <span>{teamName(names, series.teamIds[side]).name}</span>
                <span className="num">{score[side]}</span>
              </span>
            ))}
          </li>
        )
      })}
    </ul>
  )
}
