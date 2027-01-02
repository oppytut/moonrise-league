import type { GameEvent, Role, SeriesResult } from "@moonrise/engine"
import { Swords } from "lucide-react"
import { useId } from "react"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { ui } from "../copy/id/ui.ts"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { type BroadcastNames, playerName, type Side } from "./model.ts"

const SHOWN_KILLS = 3

export interface KillFeedProps {
  readonly names: BroadcastNames
  readonly result: SeriesResult
  readonly mine: Side
  /** Events of the current game that happened so far. */
  readonly events: readonly GameEvent[]
}

function Fighter({ role, name, isMine }: { role: Role; name: string; isMine: boolean }) {
  return (
    <span className="bc-feed__fighter" data-mine={isMine}>
      <RoleGlyph roleId={role} size={12} label={ui.slotName[role]} />
      <span className="bc-feed__name">{name}</span>
    </span>
  )
}

/** The newest kills, oldest first. Empty slots keep the frame its size until three kills have been made. */
export function KillFeed({ names, result, mine, events }: KillFeedProps) {
  const title = useId()
  const kills = events.flatMap((event, index) => (event.k === "kill" ? [{ event, index }] : [])).slice(-SHOWN_KILLS)
  return (
    <div className="bc-feed" data-testid="kill-feed">
      <p className="bc-feed__title" id={title}>
        {copy.killFeed}
      </p>
      {kills.length > 0 && (
        <ol aria-labelledby={title}>
          {kills.map(({ event: { side, killer, victim }, index }) => (
            <li key={index} data-mine={side === mine}>
              <Fighter role={killer} name={playerName(names, result.lineups[side][killer])} isMine={side === mine} />
              <Swords className="bc-feed__mark" aria-hidden size={12} />
              <span className="visually-hidden"> {copy.killed} </span>
              <Fighter
                role={victim}
                name={playerName(names, result.lineups[side === 0 ? 1 : 0][victim])}
                isMine={side !== mine}
              />
            </li>
          ))}
        </ol>
      )}
      {Array.from({ length: SHOWN_KILLS - kills.length }, (_, slot) => (
        <span key={slot} className="bc-feed__slot" aria-hidden="true" />
      ))}
    </div>
  )
}
