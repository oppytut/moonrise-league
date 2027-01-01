import type { SeriesResult } from "@moonrise/engine"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { Button } from "../ui/button.tsx"
import { type BroadcastNames, mySide, playerName, teamName } from "./model.ts"
import { type Cursor, gamesDecided, seriesScore } from "./progress.ts"

export interface ResultCardProps {
  readonly series: SeriesResult
  readonly cursor: Cursor
  readonly names: BroadcastNames
  readonly onNext: () => void
}

function title({ series, cursor, names }: ResultCardProps): string {
  const game = series.games[cursor.game]
  if (cursor.kind === "pause" && game && cursor.game < series.games.length - 1)
    return copy.gameDone(game.no, teamName(names, series.teamIds[game.winner]).short)
  return copy.seriesDone(teamName(names, series.teamIds[series.winner]).name)
}

export function ResultCard(props: ResultCardProps) {
  const { series, cursor, names, onNext } = props
  const decided = gamesDecided(cursor)
  const score = seriesScore(series, decided)
  const mine = mySide(series)
  const theirs = mine === 0 ? 1 : 0
  const listed = cursor.kind === "pause" ? series.games.slice(cursor.game, decided) : series.games
  const isLastGame = cursor.game === series.games.length - 1
  return (
    <section className="bc-card" data-kind={cursor.kind} data-testid="card">
      {cursor.kind === "card" && <p className="bc-card__over">{copy.quickResult}</p>}
      <h2>{title(props)}</h2>
      <p className="bc-card__score num">
        <span className="visually-hidden">{copy.seriesScore} </span>
        <span data-mine="true">{teamName(names, series.teamIds[mine]).short}</span>
        <strong>
          <span data-mine="true">{score[mine]}</span> – <span data-mine="false">{score[theirs]}</span>
        </strong>
        <span data-mine="false">{teamName(names, series.teamIds[theirs]).short}</span>
      </p>
      <ul>
        {listed.map(({ no, winner, mvp }) => (
          <li key={no}>
            {copy.game(no)} · {copy.mvp} {playerName(names, series.lineups[winner][mvp])}
          </li>
        ))}
      </ul>
      {cursor.kind === "card" && <p className="bc-note">{copy.quickResultNote}</p>}
      {cursor.kind === "pause" && (
        <Button variant="primary" onClick={onNext}>
          {isLastGame ? copy.nextSeries : copy.nextGame(cursor.game + 2)}
        </Button>
      )}
      {cursor.kind === "done" && <p className="bc-note">{copy.stageDone}</p>}
    </section>
  )
}
