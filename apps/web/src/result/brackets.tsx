import type { SeriesResult } from "@moonrise/engine"
import { type BroadcastNames, teamName } from "../broadcast/model.ts"
import { seriesScore } from "../broadcast/progress.ts"
import { result as copy } from "../copy/id/result.ts"
import { seriesName, stageName } from "../copy/id/stages.ts"
import { RankMark, SideCrest } from "./marks.tsx"
import type { SeasonReport } from "./model.ts"

const MEDALS = 3

export interface BracketPanelProps {
  readonly series: readonly SeriesResult[]
  readonly places: SeasonReport["leaguePlaces"]
  readonly title: string
  readonly names: BroadcastNames
}

export function BracketPanel({ series, places, title, names }: BracketPanelProps) {
  const stages = [...new Set(series.map(({ stageId }) => stageId))]
  return (
    <>
      <h3>{copy.places(title)}</h3>
      <ol className="places">
        {places.map(([teamId, place]) => (
          <li key={teamId} data-mine={teamId === "me" || undefined} data-champion={place[1] === 1 || undefined}>
            <span className="places__rank num">
              {place[0] === place[1] && place[0] <= MEDALS ? <RankMark rank={place[0]} /> : copy.span(place)}
            </span>
            <span className="places__team">
              <SideCrest names={names} teamId={teamId} />
              {teamName(names, teamId).name}
            </span>
          </li>
        ))}
      </ol>
      {stages.map((stageId) => {
        const games = series.filter((entry) => entry.stageId === stageId)
        return (
          <section key={stageId} className="bracket__stage">
            <h3>{copy.series(stageName(stageId), games[0]?.bestOf ?? 0)}</h3>
            <ul>
              {games.map((entry) => (
                <BracketSeries key={entry.id} series={entry} names={names} />
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}

function BracketSeries({ series, names }: { series: SeriesResult; names: BroadcastNames }) {
  const score = seriesScore(series, series.games.length)
  return (
    <li className="bracket__series">
      <span className="bracket__name">{seriesName(series.id)}</span>
      {([0, 1] as const).map((side) => {
        const teamId = series.teamIds[side]
        const won = series.winner === side
        return (
          <span key={side} data-won={won} data-mine={teamId === "me" || undefined}>
            <span>
              <span className="bracket__team">
                <SideCrest names={names} teamId={teamId} />
                {teamName(names, teamId).name}
              </span>
              {won && <span className="visually-hidden"> ({copy.won})</span>}
            </span>
            <span className="num">{score[side]}</span>
          </span>
        )
      })}
    </li>
  )
}
