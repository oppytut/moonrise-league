import { type ReactNode, useId } from "react"
import { ovrText } from "../broadcast/model.ts"
import { coachSkills } from "../copy/id/coach.ts"
import { result as copy } from "../copy/id/result.ts"
import { ui } from "../copy/id/ui.ts"
import type { SeasonSummary } from "../store/records.ts"
import { MoonRow } from "../ui/moon-row.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import type { RosterLine, SeasonReport } from "./model.ts"
import { ReportTabs } from "./tabs.tsx"
import { verdictOf } from "./verdict.ts"

export interface SeasonViewProps {
  readonly summary: SeasonSummary
  /** Absent when only the frozen summary of an old season can be shown. */
  readonly report?: SeasonReport | undefined
  readonly actions?: ReactNode | undefined
}

export function SeasonView({ summary, report, actions }: SeasonViewProps) {
  const headingId = useId()
  const { mode, season, place, eventPlace, won, lost, moons } = summary
  const verdict = verdictOf(summary)
  return (
    <article className="season" aria-labelledby={headingId}>
      <div className="season__story">
        <header className="verdict">
          <p className="verdict__meta">{copy.seasonLine(season, mode)}</p>
          <h2 id={headingId} className="verdict__league" data-champion={place[1] === 1 || undefined}>
            {copy.leagueHeadline(place)}
          </h2>
          <p className="verdict__event" data-champion={eventPlace?.[1] === 1 || undefined}>
            {copy.eventHeadline(eventPlace, report?.eventName ?? copy.eventName)}
          </p>
          <p className="verdict__line" data-verdict={verdict}>
            {copy.verdicts[verdict]}
          </p>
          <div className="verdict__moons">
            <MoonRow total={moons.length} results={moons.map((win) => (win ? "win" : "loss"))} label={copy.moons} />
            <p>
              <span className="verdict__record-label">{copy.record}</span>{" "}
              <strong className="num">{copy.recordValue(won, lost)}</strong>
            </p>
          </div>
        </header>
        {mode === "practice" && <p className="season__note">{copy.practiceNote}</p>}
        {actions}
        <Facts summary={summary} report={report} />
        <Roster lines={report?.roster ?? summary.roster} />
      </div>
      {report && <ReportTabs report={report} />}
    </article>
  )
}

function Facts({ summary, report }: Pick<SeasonViewProps, "summary" | "report">) {
  const delta = report && report.predicted.rank - report.tableRank
  return (
    <dl className="facts">
      <div>
        <dt>{copy.ovr}</dt>
        <dd>
          <span className="facts__value num">{ovrText(summary.ovr10)}</span>
          <span className="facts__hint">{copy.ovrHint}</span>
        </dd>
      </div>
      {report && (
        <div data-fact="rank">
          <dt>{copy.rank}</dt>
          <dd>
            <span className="facts__value num">{copy.rankValue(report.tableRank, report.predicted.of)}</span>
            <span className="facts__hint">{copy.predicted(report.predicted.rank)}</span>
            <span className="facts__trend" data-trend={delta && delta > 0 ? "up" : delta ? "down" : "flat"}>
              {copy.trend(report.predicted.rank, report.tableRank)}
            </span>
          </dd>
        </div>
      )}
      <div className={report ? "facts__wide" : undefined}>
        <dt>{copy.mvp}</dt>
        <dd>
          <span className="facts__value">{summary.mvp ?? copy.noMvp}</span>
          {report && summary.mvp !== null && <span className="facts__hint">{copy.mvpGames(report.mvpGames)}</span>}
        </dd>
      </div>
    </dl>
  )
}

function Roster({ lines }: { lines: readonly RosterLine[] }) {
  const headingId = useId()
  return (
    <section className="roster" aria-labelledby={headingId}>
      <div className="roster__head">
        <h3 id={headingId}>{copy.roster}</h3>
        {lines.some(({ rating }) => rating !== undefined) && <span aria-hidden="true">{copy.ratingHead}</span>}
      </div>
      <ul>
        {lines.map(({ slot, name, team, season, rating, skill }) => (
          <li key={slot}>
            <span className="roster__slot">
              <span className="roster__glyph">
                {slot !== "SUB" && slot !== "COACH" && <RoleGlyph roleId={slot} size={14} />}
              </span>
              <span title={ui.slotName[slot]}>{ui.slotShort[slot]}</span>
            </span>
            <span className="roster__who">
              <strong>{name}</strong>
              <span>{copy.from(team, season)}</span>
              {skill !== undefined && <span>{skill === null ? copy.noSkill : coachSkills[skill].name}</span>}
            </span>
            {rating !== undefined && (
              <span className="roster__rating num">
                <span className="visually-hidden">{copy.rating(rating)}</span>
                <span aria-hidden="true">{rating}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
