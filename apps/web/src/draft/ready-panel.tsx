import { type Catalog, findTeam, HARD_BUDGET, ME, PLAYOFF_TEAMS } from "@moonrise/engine"
import { Fragment } from "react"
import { draft } from "../copy/id/draft.ts"
import { ovrText } from "../format.ts"

export interface ReadyPanelProps {
  readonly catalog: Catalog
  readonly table: readonly { readonly teamId: string; readonly ovr10: number }[]
  readonly budget: number | null
}

export function ReadyPanel({ catalog, table, budget }: ReadyPanelProps) {
  const rank = table.findIndex(({ teamId }) => teamId === ME) + 1

  return (
    <div className="panel ready">
      <div className="panel__head">
        <h2 tabIndex={-1} data-focus>
          {draft.ready.title}
        </h2>
      </div>
      <dl className="ready__numbers">
        <dt>{draft.ready.rank}</dt>
        <dd className="num">{draft.ready.of(rank, table.length)}</dd>
      </dl>
      <div className="ready__more">
        {budget !== null && <p>{draft.ready.cost(HARD_BUDGET - budget, HARD_BUDGET)}</p>}
        <h3>{draft.ready.table}</h3>
        <ol className="ready__table">
          {table.map(({ teamId, ovr10 }, index) => (
            <Fragment key={teamId}>
              <li data-me={teamId === ME || undefined}>
                <span className="num">{index + 1}</span>
                <span>{teamId === ME ? draft.ready.mine : findTeam(catalog, teamId).name}</span>
                <span className="num">{ovrText(ovr10)}</span>
              </li>
              {index === PLAYOFF_TEAMS - 1 && table.length > PLAYOFF_TEAMS && (
                <li className="ready__cut">{draft.ready.cut(PLAYOFF_TEAMS)}</li>
              )}
            </Fragment>
          ))}
        </ol>
        <p className="ready__note">{draft.ready.cohesion}</p>
      </div>
    </div>
  )
}
