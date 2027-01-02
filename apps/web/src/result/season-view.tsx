import { ME } from "@moonrise/engine"
import { type ReactNode, useId } from "react"
import { type BroadcastNames, teamName } from "../broadcast/model.ts"
import { coachSkills } from "../copy/id/coach.ts"
import { result as copy } from "../copy/id/result.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText } from "../format.ts"
import type { SeasonSummary } from "../store/records.ts"
import { MoonRow } from "../ui/moon-row.tsx"
import { accentStyle, PlayerFace } from "../ui/player-row.tsx"
import { SlotGlyph } from "../ui/slot-glyph.tsx"
import { TeamCrest } from "../ui/team-crest.tsx"
import { MvpBadge, RankBadge, VerdictBadge } from "../ui/verdict-badge.tsx"
import type { RosterLine, SeasonReport } from "./model.ts"
import { ReportTabs } from "./tabs.tsx"
import { verdictOf } from "./verdict.ts"

export interface SeasonViewProps {
  /** The name the player gave the team; its letters go on the crest. */
  readonly myName: string
  readonly summary: SeasonSummary
  /** Absent when only the frozen summary of an old season can be shown. */
  readonly report?: SeasonReport | undefined
  readonly actions?: ReactNode | undefined
}

/** Texts keep saying "Timmu"; only the crest carries the name of the player, as it does in the draft. */
function withCrest(report: SeasonReport, myName: string): SeasonReport {
  const { names } = report
  const mine = { ...teamName(names, ME), short: myName }
  return { ...report, names: { ...names, teams: { ...names.teams, [ME]: mine } } }
}

export function SeasonView({ myName, summary, report, actions }: SeasonViewProps) {
  const headingId = useId()
  const { mode, season, place, eventPlace, won, lost, moons } = summary
  const verdict = verdictOf(summary)
  return (
    <article className="season" aria-labelledby={headingId}>
      <div className="season__story">
        <header className="verdict" data-verdict={verdict}>
          <div className="verdict__team">
            <TeamCrest short={myName} tone="you" size={40} />
            <p className="verdict__meta">{copy.seasonLine(season, mode)}</p>
          </div>
          <div className="verdict__main">
            <div className="verdict__titles">
              <h2 id={headingId} className="verdict__league" data-champion={place[1] === 1 || undefined}>
                {copy.leagueHeadline(place)}
              </h2>
              <p className="verdict__event" data-champion={eventPlace?.[1] === 1 || undefined}>
                {copy.eventHeadline(eventPlace, report?.eventName ?? copy.eventName)}
              </p>
            </div>
            <VerdictBadge verdict={verdict} size={88} className="verdict__badge" />
          </div>
          <p className="verdict__line" data-verdict={verdict}>
            {copy.verdicts[verdict]}
          </p>
          <div className="verdict__moons">
            <MoonRow total={moons.length} results={moons.map((win) => (win ? "win" : "loss"))} label={copy.moons} />
            <p className="verdict__record">
              <span className="verdict__record-label">{copy.record}</span>{" "}
              <strong className="num">{copy.recordValue(won, lost)}</strong>
            </p>
          </div>
        </header>
        {mode === "practice" && <p className="season__note">{copy.practiceNote}</p>}
        {actions}
        <Facts summary={summary} report={report} />
        <Roster lines={report?.roster ?? summary.roster} names={report?.names} />
      </div>
      {report && <ReportTabs report={withCrest(report, myName)} />}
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
            <span className="facts__lead">
              <RankBadge rank={report.tableRank} of={report.predicted.of} size={40} />
              <span className="facts__value num">{copy.rankValue(report.tableRank, report.predicted.of)}</span>
            </span>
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
          <span className="facts__lead">
            {summary.mvp !== null && <MvpBadge size={36} />}
            <span className="facts__value">{summary.mvp ?? copy.noMvp}</span>
          </span>
          {report && summary.mvp !== null && <span className="facts__hint">{copy.mvpGames(report.mvpGames)}</span>}
        </dd>
      </div>
    </dl>
  )
}

interface RosterProps {
  readonly lines: readonly RosterLine[]
  /** Absent for a frozen summary, which knows the teams by name only and so shows no crests. */
  readonly names: BroadcastNames | undefined
}

function Roster({ lines, names }: RosterProps) {
  const teams = Object.values(names?.teams ?? {})
  const headingId = useId()
  return (
    <section className="roster" aria-labelledby={headingId}>
      <div className="roster__head">
        <h3 id={headingId}>{copy.roster}</h3>
        {lines.some(({ rating }) => rating !== undefined) && <span aria-hidden="true">{copy.ratingHead}</span>}
      </div>
      <ul>
        {lines.map(({ slot, name, team, season, rating, skill }) => (
          <li key={slot} style={accentStyle(slot)}>
            <span className="roster__slot">
              <SlotGlyph slot={slot} />
              <span className="dense" title={ui.slotName[slot]}>
                {ui.slotShort[slot]}
              </span>
            </span>
            <PlayerFace name={name} accent={slot} team={teams.find((origin) => origin.name === team)?.short} />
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
