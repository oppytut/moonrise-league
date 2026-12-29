import { teamName } from "../broadcast/model.ts"
import { broadcastCopy } from "../copy/id/broadcast.ts"
import { result as copy } from "../copy/id/result.ts"
import "../ui/moon-row.css"
import type { SeasonReport } from "./model.ts"

export function MatchesPanel({ report: { matches, names } }: { report: SeasonReport }) {
  return (
    <ol className="matches">
      {matches.map(({ id, stageId, bestOf, opponentId, score: [mine, theirs], won, games }) => (
        <li key={id} className="match" data-won={won}>
          <p className="match__stage">{copy.series(broadcastCopy.stage(stageId), bestOf)}</p>
          <p className="match__line">
            <Moon won={won} />
            <span className="match__opponent">{copy.matches.versus(teamName(names, opponentId).name)}</span>
            <span className="match__score num">{copy.history.score(mine, theirs)}</span>
            <span className="visually-hidden">{won ? copy.matches.win : copy.matches.loss}</span>
          </p>
          <ul className="match__games">
            {games.map((game) => (
              <li key={game.no} data-won={game.won}>
                <Moon won={game.won} />
                <span className="match__game">{copy.matches.game(game.no)}</span>
                <span className="match__mvp">{copy.matches.mvp(game.mvp)}</span>
                <span className="visually-hidden">({game.won ? copy.won : copy.lost})</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

function Moon({ won }: { won: boolean }) {
  return (
    <svg className="moon" data-state={won ? "win" : "loss"} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r={won ? 9 : 8} />
    </svg>
  )
}
