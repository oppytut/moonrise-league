import type { Action } from "@moonrise/engine"
import { ChevronDown } from "lucide-react"
import { type ReactNode, type Ref, useId, useMemo, useState } from "react"
import type { CatalogState } from "../catalog.ts"
import { result as copy } from "../copy/id/result.ts"
import { practiceActions, type ReadyCatalog, sameSeason } from "../run.ts"
import type { HistoryEntry, SavedRun } from "../store/records.ts"
import { Button } from "../ui/button.tsx"
import { MoonRow } from "../ui/moon-row.tsx"
import { Notice } from "../ui/notice.tsx"
import { TeamCrest } from "../ui/team-crest.tsx"
import { VerdictBadge } from "../ui/verdict-badge.tsx"
import { openEntry } from "./model.ts"
import { SeasonView } from "./season-view.tsx"
import { verdictOf } from "./verdict.ts"

export interface HistoryProps {
  readonly entries: readonly HistoryEntry[]
  /** The season already shown above, listed but not opened twice. */
  readonly current: SavedRun | null
  readonly catalog: CatalogState
  readonly onPractice: (actions: readonly Action[]) => void
  readonly empty?: ReactNode | undefined
  readonly ref?: Ref<HTMLElement> | undefined
}

const keyOf = ({ config }: HistoryEntry) => `${config.draftSeed}/${config.seasonSeed}`

export function SeasonHistory({ entries, current, catalog, onPractice, empty, ref }: HistoryProps) {
  const headingId = useId()
  const [open, setOpen] = useState<string | null>(null)
  return (
    <section ref={ref} className="history" tabIndex={-1} aria-labelledby={headingId}>
      <h2 id={headingId}>{copy.history.title}</h2>
      {entries.length === 0 ? (
        empty
      ) : (
        <ol className="history__list">
          {entries.map((entry) => {
            const key = keyOf(entry)
            const isCurrent = current !== null && sameSeason(entry, current)
            return (
              <Entry
                key={key}
                entry={entry}
                isCurrent={isCurrent}
                isOpen={open === key}
                onToggle={() => setOpen(open === key ? null : key)}
              >
                <EntryDetails entry={entry} catalog={catalog} onPractice={onPractice} />
              </Entry>
            )
          })}
        </ol>
      )}
      <p className="history__device">{copy.history.device}</p>
    </section>
  )
}

interface EntryProps {
  readonly entry: HistoryEntry
  readonly isCurrent: boolean
  readonly isOpen: boolean
  readonly onToggle: () => void
  readonly children: ReactNode
}

function Entry({ entry: { name, summary, finishedAt }, isCurrent, isOpen, onToggle, children }: EntryProps) {
  const panelId = useId()
  const head = (
    <>
      <span className="entry__art">
        <VerdictBadge verdict={verdictOf(summary)} size={52} />
        <TeamCrest short={name} tone="you" size={26} className="entry__crest" />
      </span>
      <span className="entry__top">
        <strong className="entry__place" data-champion={summary.place[1] === 1 || undefined}>
          {copy.leagueHeadline(summary.place)}
        </strong>
        <span className="entry__score">
          <span className="num">{copy.history.score(summary.won, summary.lost)}</span>
          <span className="entry__score-label">{copy.history.scoreLabel}</span>
        </span>
      </span>
      <MoonRow total={summary.moons.length} results={summary.moons.map((won) => (won ? "win" : "loss"))} />
      <span className="entry__meta">
        {copy.seasonLine(summary.season, summary.mode)} · {copy.history.date(finishedAt)}
        {isCurrent && <span className="entry__current">{copy.history.current}</span>}
      </span>
    </>
  )
  return (
    <li className="entry" data-open={isOpen || undefined}>
      {isCurrent ? (
        <div className="entry__head">{head}</div>
      ) : (
        <button
          type="button"
          className="entry__head"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={onToggle}
        >
          {head}
          <ChevronDown className="entry__chevron" aria-hidden size={20} />
        </button>
      )}
      {isOpen && !isCurrent && (
        <div className="entry__body" id={panelId}>
          {children}
        </div>
      )}
    </li>
  )
}

interface EntryDetailsProps {
  readonly entry: HistoryEntry
  readonly catalog: CatalogState
  readonly onPractice: (actions: readonly Action[]) => void
}

function EntryDetails({ entry, catalog, onPractice }: EntryDetailsProps) {
  if (catalog.status !== "ready")
    return <p className="history__device">{catalog.status === "loading" ? copy.loading : copy.failedTitle}</p>
  return <Replayed entry={entry} catalog={catalog} onPractice={onPractice} />
}

function Replayed({ entry, catalog, onPractice }: EntryDetailsProps & { catalog: ReadyCatalog }) {
  const detail = useMemo(() => openEntry(entry, catalog, copy.myTeam), [entry, catalog])
  if (detail.kind === "full")
    return <SeasonView myName={entry.name} summary={detail.report.summary} report={detail.report} />
  const team = practiceActions(entry.actions, catalog)
  return (
    <>
      <Notice
        title={copy.history.frozenTitle}
        action={team && <Button onClick={() => onPractice(team)}>{copy.history.practice}</Button>}
      >
        {copy.history[detail.reason]}
        {!team && ` ${copy.history.noTeam}`}
      </Notice>
      <SeasonView myName={entry.name} summary={entry.summary} />
    </>
  )
}
