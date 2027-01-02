import type { SeriesResult } from "@moonrise/engine"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { SeasonCrest } from "../season/season-crest.tsx"
import { Button } from "../ui/button.tsx"
import { MvpBadge } from "../ui/verdict-badge.tsx"
import { type BroadcastNames, mySide, playerName, type Side, teamName } from "./model.ts"
import { type Cursor, gamesDecided, seriesScore } from "./progress.ts"

export interface ResultCardProps {
  readonly series: SeriesResult
  readonly cursor: Cursor
  readonly names: BroadcastNames
  readonly onNext: () => void
}

function outcome({ series, cursor, names }: ResultCardProps): { readonly title: string; readonly winner: Side } {
  const game = series.games[cursor.game]
  if (cursor.kind === "pause" && game && cursor.game < series.games.length - 1)
    return { title: copy.gameDone(game.no, teamName(names, series.teamIds[game.winner]).short), winner: game.winner }
  return { title: copy.seriesDone(teamName(names, series.teamIds[series.winner]).name), winner: series.winner }
}

function CardTeam({ names, teamId, isMine }: { names: BroadcastNames; teamId: string; isMine: boolean }) {
  return (
    <span className="bc-card__team" data-mine={isMine}>
      <SeasonCrest teamId={teamId} names={names} size={36} />
      <span>{teamName(names, teamId).short}</span>
    </span>
  )
}

export function ResultCard(props: ResultCardProps) {
  const { series, cursor, names, onNext } = props
  const decided = gamesDecided(cursor)
  const score = seriesScore(series, decided)
  const mine = mySide(series)
  const theirs = mine === 0 ? 1 : 0
  const { title, winner: leader } = outcome(props)
  const listed = cursor.kind === "pause" ? series.games.slice(cursor.game, decided) : series.games
  const isLastGame = cursor.game === series.games.length - 1
  return (
    <section className="bc-card" data-mine={leader === mine} data-kind={cursor.kind} data-testid="card">
      {cursor.kind === "card" && <p className="bc-card__over">{copy.quickResult}</p>}
      <h2>{title}</h2>
      <p className="bc-card__score num">
        <span className="visually-hidden">{copy.seriesScore} </span>
        <CardTeam names={names} teamId={series.teamIds[mine]} isMine />
        <strong>
          <span data-mine="true">{score[mine]}</span> – <span data-mine="false">{score[theirs]}</span>
        </strong>
        <CardTeam names={names} teamId={series.teamIds[theirs]} isMine={false} />
      </p>
      <ul>
        {listed.map(({ no, winner, mvp }) => (
          <li key={no}>
            <MvpBadge size={20} />
            <span>
              {copy.game(no)} · {copy.mvp} <b>{playerName(names, series.lineups[winner][mvp])}</b>
            </span>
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
