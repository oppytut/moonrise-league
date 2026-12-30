import { type Catalog, findTeam, HARD_BUDGET, ME, type OvrPart } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"
import { ovrText } from "../format.ts"
import { summarizeOvr } from "./model.ts"

export interface ReadyPanelProps {
  readonly catalog: Catalog
  readonly parts: readonly OvrPart[]
  readonly starterIds: readonly string[]
  readonly table: readonly { readonly teamId: string; readonly ovr10: number }[]
  readonly coachName: string | undefined
  readonly budget: number | null
}

export function ReadyPanel({ catalog, parts, starterIds, table, coachName, budget }: ReadyPanelProps) {
  const summary = summarizeOvr(parts, starterIds)
  const rank = table.findIndex(({ teamId }) => teamId === ME) + 1

  return (
    <div className="panel ready">
      <div className="panel__head">
        <h2 tabIndex={-1} data-focus>
          {draft.ready.title}
        </h2>
        {coachName && <p>{draft.ready.coach(coachName)}</p>}
      </div>
      <dl className="ready__numbers">
        <div>
          <dt>{draft.ready.ovr}</dt>
          <dd className="num">{summary.total10 === null ? draft.ovr.none : ovrText(summary.total10)}</dd>
        </div>
        <div>
          <dt>{draft.ready.chemistry}</dt>
          <dd className="num">{draft.chemistry.value(summary.chemistryPoints)}</dd>
        </div>
        <div>
          <dt>{draft.ready.rank}</dt>
          <dd className="num">{draft.ready.of(rank, table.length)}</dd>
        </div>
      </dl>
      <div className="ready__more">
        {budget !== null && <p>{draft.ready.cost(HARD_BUDGET - budget, HARD_BUDGET)}</p>}
        <h3>{draft.ready.table}</h3>
        <ol className="ready__table">
          {table.map(({ teamId, ovr10 }, index) => (
            <li key={teamId} data-me={teamId === ME || undefined}>
              <span className="num">{index + 1}</span>
              <span>{teamId === ME ? draft.ready.mine : findTeam(catalog, teamId).name}</span>
              <span className="num">{ovrText(ovr10)}</span>
            </li>
          ))}
        </ol>
        <p className="ready__note">{draft.ready.cohesion}</p>
      </div>
    </div>
  )
}
