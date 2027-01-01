import { type Catalog, ME, type RunState, type SeriesResult } from "@moonrise/engine"
import { useEffect, useRef } from "react"
import { season as copy } from "../copy/id/season.ts"
import { type BracketMatch, type BracketSide, bracketName, bracketRounds, originText } from "./bracket.ts"
import { type StageKind, stageKind } from "./model.ts"
import "./bracket.css"

export interface BracketProps {
  readonly kind: Exclude<StageKind, "week">
  readonly state: RunState
  /** The series of the next stage; only their pairings are drawn. */
  readonly next: readonly SeriesResult[]
  readonly catalog: Catalog
}

const ROUND_GAP_PX = 8

export function Bracket({ kind, state, next, catalog }: BracketProps) {
  const root = useRef<HTMLElement>(null)
  const played = state.series.filter((series) => stageKind(series.stageId) === kind)
  const rounds = bracketRounds(kind, played, next)

  // On a phone the next round can be far down the list, so it is brought into the scrolling panel.
  useEffect(() => {
    const box = root.current
    const round = box?.querySelector<HTMLElement>('[data-next="true"]')
    const scroller = box?.closest<HTMLElement>(".musim__panel")
    if (!round || !scroller || round === round.parentElement?.firstElementChild) return
    scroller.scrollTop += round.getBoundingClientRect().top - scroller.getBoundingClientRect().top - ROUND_GAP_PX
  }, [])

  return (
    <section ref={root} className="musim-bracket" aria-label={copy.bracket[kind]}>
      <h2>{copy.bracket[kind]}</h2>
      <p className="musim-note">{kind === "playoffs" ? copy.bracket.playoffsNote : copy.bracket.eventNote}</p>
      <ol className="musim-bracket__rounds">
        {rounds.map(({ stageId, matches }) => (
          <li key={stageId} data-next={matches.some((match) => match.status === "next")}>
            <h3>
              {copy.bracket.stage(stageId)}{" "}
              <small className="musim-bracket__of">{copy.bracket.stageOf(rounds.length)}</small>
            </h3>
            {matches.map((match) => (
              <Match key={match.id} match={match} state={state} catalog={catalog} />
            ))}
          </li>
        ))}
      </ol>
    </section>
  )
}

function Match({ match, state, catalog }: { match: BracketMatch; state: RunState; catalog: Catalog }) {
  const { id, status, isMine, sides } = match
  return (
    <div className="musim-match" data-status={status} data-mine={isMine || undefined} data-series={id}>
      <p className="musim-match__label">
        <span>{bracketName(id)}</span>
        {status === "next" && <span>{copy.bracket.next}</span>}
      </p>
      <ul>
        {([0, 1] as const).map((side) => (
          <Side key={side} side={sides[side]} state={state} catalog={catalog} />
        ))}
      </ul>
    </div>
  )
}

function Side({ side, state, catalog }: { side: BracketSide; state: RunState; catalog: Catalog }) {
  const { teamId, origin, wins, isWinner } = side
  if (teamId === null)
    return (
      <li className="musim-match__side" data-unknown="true">
        <span>{origin && originText(origin)}</span>
      </li>
    )
  const team = catalog.teams.find((entry) => entry.id === teamId)
  const season = catalog.seasons.find((entry) => entry.id === state.seasonId)
  const isInvited = team !== undefined && !season?.teamIds.includes(teamId)
  return (
    <li className="musim-match__side" data-me={teamId === ME || undefined} data-won={isWinner || undefined}>
      <span>
        {teamId === ME ? copy.bracket.mine : team?.name}
        {isInvited && <small>{team.region}</small>}
      </span>
      {wins !== null && (
        <span className="num">
          {wins}
          {isWinner && <span className="visually-hidden"> {copy.bracket.winner}</span>}
        </span>
      )}
    </li>
  )
}
