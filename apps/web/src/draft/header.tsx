import { type Catalog, findPlayer, findTeam, type OvrPart, type RunState } from "@moonrise/engine"
import { ChevronLeft } from "lucide-react"
import { draft } from "../copy/id/draft.ts"
import { ui } from "../copy/id/ui.ts"
import { SampleBadge } from "../sample-badge.tsx"
import { StatChip } from "../ui/stat-chip.tsx"
import { formatTenths, type OvrSummary, type StarterRow, summarizeOvr } from "./model.ts"
import { starterIds } from "./team.ts"

export interface DraftHeaderProps {
  readonly state: RunState
  readonly catalog: Catalog
  readonly parts: readonly OvrPart[]
  readonly ratingsVisible: boolean
}

export function DraftHeader({ state, catalog, parts, ratingsVisible }: DraftHeaderProps) {
  const summary = summarizeOvr(parts, starterIds(state.slots))
  const ovr = !ratingsVisible
    ? ui.hiddenRating
    : summary.total10 === null
      ? draft.ovr.none
      : formatTenths(summary.total10)
  return (
    <header className="draft__head">
      <a className="draft__back" href="#/" aria-label={draft.home}>
        <ChevronLeft aria-hidden size={24} />
      </a>
      <div className="draft__title">
        <h1>{draft.titles[state.config.mode]}</h1>
        <SampleBadge />
      </div>
      <StatChip label={draft.ovr.label} value={ovr}>
        <OvrBreakdown summary={summary} catalog={catalog} ratingsVisible={ratingsVisible} />
      </StatChip>
      <StatChip label={draft.chemistry.label} value={draft.chemistry.value(summary.chemistryPoints)}>
        <ChemistryBreakdown summary={summary} catalog={catalog} />
      </StatChip>
    </header>
  )
}

interface OvrBreakdownProps {
  readonly summary: OvrSummary
  readonly catalog: Catalog
  readonly ratingsVisible: boolean
}

function OvrBreakdown({ summary, catalog, ratingsVisible }: OvrBreakdownProps) {
  const name = (playerId: string) => findPlayer(catalog, playerId).name
  if (!ratingsVisible) {
    const penalised = summary.starters.filter(({ penalty }) => penalty !== 0)
    return (
      <>
        <p>{draft.ovr.hidden}</p>
        <dl className="breakdown">
          {penalised.map(({ playerId, penalty }) => (
            <Line key={playerId} term={name(playerId)} value={draft.ovr.penalty(ui.signed(penalty))} />
          ))}
          <Line
            term={draft.ovr.chemistry(summary.chemistryPoints)}
            value={`+${formatTenths(summary.chemistry10)} OVR`}
          />
        </dl>
        {penalised.length === 0 && <p>{draft.ovr.noPenalty}</p>}
      </>
    )
  }
  return (
    <>
      <p>{summary.total10 === null ? draft.ovr.incomplete : draft.ovr.intro}</p>
      <dl className="breakdown">
        {summary.starters.map((row) => (
          <Line key={row.playerId} term={name(row.playerId)} value={ratingText(row)} />
        ))}
        {summary.average10 !== null && <Line term={draft.ovr.average} value={formatTenths(summary.average10)} />}
        <Line term={draft.ovr.chemistry(summary.chemistryPoints)} value={`+${formatTenths(summary.chemistry10)}`} />
        {summary.total10 !== null && (
          <Line term={draft.ovr.total} value={formatTenths(summary.total10)} strong={true} />
        )}
      </dl>
      <p>{draft.ovr.later}</p>
    </>
  )
}

function ratingText({ rating, penalty, cap }: StarterRow): string {
  const changes = [
    penalty === 0 ? null : draft.ovr.penalty(ui.signed(penalty)),
    cap === 0 ? null : draft.ovr.cap,
  ].filter((change) => change !== null)
  return changes.length === 0 ? `${rating}` : `${rating}, ${changes.join(", ")}`
}

function ChemistryBreakdown({ summary, catalog }: { summary: OvrSummary; catalog: Catalog }) {
  return (
    <>
      <p>{draft.chemistry.rule}</p>
      {summary.starters.length === 0 ? (
        <p>{draft.chemistry.empty}</p>
      ) : (
        <dl className="breakdown">
          {summary.starters.map(({ playerId }) => {
            const { name, teamId } = findPlayer(catalog, playerId)
            const team = findTeam(catalog, teamId)
            const season = catalog.seasons.find(({ id }) => id === team.seasonId)
            const label = season ? `${team.name} \u00b7 ${draft.season(season.number)}` : team.name
            return <Line key={playerId} term={name} value={label} />
          })}
        </dl>
      )}
      <p>
        <strong>{draft.ovr.chemistry(summary.chemistryPoints)}.</strong>{" "}
        {draft.chemistry.bonus(`+${formatTenths(summary.chemistry10)}`)}
      </p>
    </>
  )
}

function Line({ term, value, strong = false }: { term: string; value: string; strong?: boolean }) {
  return (
    <div className="breakdown__line" data-strong={strong || undefined}>
      <dt>{term}</dt>
      <dd>{value}</dd>
    </div>
  )
}
