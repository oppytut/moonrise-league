import { ROLES, type Role, type RoleStats } from "@moonrise/engine"
import { ArrowDown, ArrowUp, Minus } from "lucide-react"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { ui } from "../copy/id/ui.ts"
import { SeasonCrest } from "../season/season-crest.tsx"
import { FormArrow } from "../ui/form-arrow.tsx"
import { accentStyle, PlayerFace } from "../ui/player-row.tsx"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { type BroadcastNames, type BroadcastSeries, playerName, type Side, teamName } from "./model.ts"

export function FormLegend() {
  return (
    <p className="bc-legend-line">
      {copy.formLegend}
      <span data-direction="up">
        <ArrowUp aria-hidden size={12} strokeWidth={3} />
        {copy.formUp}
      </span>
      <span data-direction="down">
        <ArrowDown aria-hidden size={12} strokeWidth={3} />
        {copy.formDown}
      </span>
      <span data-direction="flat">
        <Minus aria-hidden size={12} strokeWidth={3} />
        {copy.formFlat}
      </span>
      <span className="bc-legend-line__kda" aria-hidden="true">
        <span className="num">{copy.kdaSample}</span>
        {copy.kdaLegend}
      </span>
    </p>
  )
}

export interface RosterProps {
  readonly names: BroadcastNames
  readonly series: BroadcastSeries
  readonly side: Side
  readonly isMine: boolean
  readonly stats: Readonly<Record<Role, RoleStats>>
}

export function Roster({ names, series, side, isMine, stats }: RosterProps) {
  const { teamIds, lineups } = series.result
  const { short } = teamName(names, teamIds[side])
  return (
    <section className="bc-roster" data-mine={isMine} aria-label={copy.roster(short)}>
      <h2 className="bc-roster__head">
        <span className="bc-shape" aria-hidden="true" />
        <SeasonCrest teamId={teamIds[side]} names={names} size={18} />
        <span>
          {isMine ? copy.you : copy.opponent} · {short}
        </span>
      </h2>
      <ul>
        {ROLES.map((role) => {
          const { kills, deaths, assists } = stats[role]
          return (
            <li key={role} style={accentStyle(role)}>
              <PlayerFace name={playerName(names, lineups[side][role])} accent={role} size={30} />
              <RoleGlyph roleId={role} size={12} />
              <span className="bc-roster__role">{ui.slotShort[role]}</span>
              <span className="bc-roster__name">{playerName(names, lineups[side][role])}</span>
              <FormArrow steps={series.form[side][role]} />
              <span className="bc-roster__kda num">
                <span className="visually-hidden">K/D/A </span>
                {copy.kda(kills, deaths, assists)}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
