import {
  compareMvps,
  foldStats,
  type GameEvent,
  type PlayerStat,
  ROLES,
  type Role,
  type RoleStats,
} from "@moonrise/engine"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText } from "../format.ts"
import { SeasonCrest } from "../season/season-crest.tsx"
import { accentStyle } from "../ui/player-row.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { MvpBadge } from "../ui/verdict-badge.tsx"
import { commentary } from "./commentary.ts"
import {
  type BeforeAfter,
  type BroadcastNames,
  type BroadcastSeries,
  minutesText,
  playerName,
  type Side,
  teamName,
} from "./model.ts"

export interface MatchPanelProps {
  readonly names: BroadcastNames
  readonly series: BroadcastSeries
  readonly mine: Side
  readonly gameIndex: number
  /** Events of the current game that happened so far. */
  readonly events: readonly GameEvent[]
  readonly decided: number
}

const BIG_MOMENTS: ReadonlySet<GameEvent["k"]> = new Set(["lord", "base"])

type StatRows = Readonly<Record<Role, RoleStats>>

function KdaTable({ names, series, mine, side, stats }: MatchPanelProps & { side: Side; stats: StatRows }) {
  const { teamIds, lineups } = series.result
  return (
    <table className="bc-table bc-table--side" data-mine={side === mine}>
      <caption>
        <SeasonCrest teamId={teamIds[side]} names={names} size={24} /> {teamName(names, teamIds[side]).name}
      </caption>
      <thead>
        <tr>
          <th scope="col" className="bc-table__name">
            {copy.player}
          </th>
          <th scope="col">{copy.kdaHead}</th>
        </tr>
      </thead>
      <tbody>
        {ROLES.map((role) => (
          <tr key={role} style={accentStyle(role)}>
            <th scope="row" className="bc-table__name">
              <RoleGlyph roleId={role} size={12} label={ui.slotName[role]} />
              {playerName(names, lineups[side][role])}
            </th>
            <td>{copy.kda(stats[role].kills, stats[role].deaths, stats[role].assists)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function SeasonStats({
  rows,
  names,
  isAfter,
}: {
  rows: readonly PlayerStat[]
  names: BroadcastNames
  isAfter: boolean
}) {
  const mine = rows.filter((row) => row.teamId === "me").sort(compareMvps)
  return (
    <>
      <h2 className="bc-heading">{copy.seasonStats}</h2>
      {mine.length === 0 ? (
        <p className="bc-note">{copy.noStats}</p>
      ) : (
        <table className="bc-table">
          <caption className="bc-note">{isAfter ? copy.seasonStatsAfter : copy.seasonStatsBefore}</caption>
          <thead>
            <tr>
              <th scope="col" className="bc-table__name">
                {copy.player}
              </th>
              <th scope="col">{copy.games}</th>
              <th scope="col">{copy.kdaHead}</th>
              <th scope="col">{copy.mvpCount}</th>
            </tr>
          </thead>
          <tbody>
            {mine.map(({ playerId, role, games, kills, deaths, assists, mvps }) => (
              <tr key={playerId} style={accentStyle(role)}>
                <th scope="row" className="bc-table__name">
                  <RoleGlyph roleId={role} size={12} label={ui.slotName[role]} />
                  {playerName(names, playerId)}
                </th>
                <td>{games}</td>
                <td>{copy.kda(kills, deaths, assists)}</td>
                <td>{mvps}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

export interface StatisticsProps extends MatchPanelProps {
  readonly season: BeforeAfter<PlayerStat>
  readonly isLive: boolean
  readonly isStageShown: boolean
}

export function Statistics(props: StatisticsProps) {
  const { events, gameIndex, mine, season, isLive, isStageShown, names } = props
  const stats = foldStats(events)
  return (
    <>
      <h2 className="bc-heading">{copy.gameStats(gameIndex + 1, isLive)}</h2>
      {([mine, mine === 0 ? 1 : 0] as const).map((side) => (
        <KdaTable key={side} {...props} side={side} stats={stats[side]} />
      ))}
      <SeasonStats rows={isStageShown ? season.after : season.before} names={names} isAfter={isStageShown} />
    </>
  )
}

export function Detail({ names, series, mine, events, decided }: MatchPanelProps) {
  const { teamIds, ovr10, games, lineups } = series.result
  return (
    <>
      <h2 className="bc-heading">{copy.gameList}</h2>
      {decided === 0 ? (
        <p className="bc-note">{copy.noGames}</p>
      ) : (
        <ol className="bc-list">
          {games.slice(0, decided).map(({ no, winner, seconds, mvp }) => (
            <li key={no}>
              {copy.gameRow(no, teamName(names, teamIds[winner]).short, minutesText(seconds))}
              {" · "}
              <MvpBadge size={18} /> {copy.mvp} {playerName(names, lineups[winner][mvp])}
            </li>
          ))}
        </ol>
      )}
      <h2 className="bc-heading">{copy.events}</h2>
      {events.length === 0 ? (
        <p className="bc-note">{copy.noEvents}</p>
      ) : (
        <ol className="bc-events">
          {events
            .map((event, index) => ({ event, index }))
            .reverse()
            .map(({ event, index }) => (
              <li key={index} data-mine={event.side === mine} data-big={BIG_MOMENTS.has(event.k) || undefined}>
                <span className="bc-shape" aria-hidden="true" />
                <span className="num">{minutesText(event.at)}</span>
                <span>{commentary(event, series.result, names)}</span>
              </li>
            ))}
        </ol>
      )}
      <h2 className="bc-heading">{copy.strength}</h2>
      <ul className="bc-strength">
        {([mine, mine === 0 ? 1 : 0] as const).map((side) => (
          <li key={side}>
            <SeasonCrest teamId={teamIds[side]} names={names} size={24} />
            <span>
              {teamName(names, teamIds[side]).name}: {copy.ovr(ovrText(ovr10[side]))}
            </span>
            {teamIds[side] !== "me" && <span className="bc-note">{copy.cohesion}</span>}
            {teamIds[side] === "me" && names.coach && <span className="bc-note">{copy.coach(names.coach)}</span>}
          </li>
        ))}
      </ul>
      <h2 className="bc-heading">{copy.legend}</h2>
      <p className="bc-note">{copy.mapShapes}</p>
      <ul className="bc-legend">
        {ROLES.map((role) => (
          <li key={role} style={accentStyle(role)}>
            <RoleGlyph roleId={role} size={14} />
            {ui.slotName[role]}
          </li>
        ))}
      </ul>
      <h2 className="bc-heading">{copy.highlights}</h2>
      <p className="bc-note">{copy.highlightsExplain}</p>
    </>
  )
}
