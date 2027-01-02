import { type Catalog, findPlayer, type OvrPart, ROLES, type RunState } from "@moonrise/engine"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText, signed10 } from "../format.ts"
import { PlayerFace } from "../ui/player-row.tsx"
import { Sheet } from "../ui/sheet.tsx"
import "./sheets.css"

export interface OvrSheetProps {
  readonly open: boolean
  readonly ovr10: number
  readonly parts: readonly OvrPart[]
  readonly state: RunState
  readonly catalog: Catalog
  readonly onClose: () => void
}

export function OvrSheet({ open, ovr10, parts, state, catalog, onClose }: OvrSheetProps) {
  const sum = (kind: OvrPart["kind"], playerId: string | null): number =>
    parts
      .filter((part) => part.kind === kind && part.playerId === playerId)
      .reduce((total, part) => total + part.value10, 0)
  // One rating point of a starter is two tenths of OVR.
  const points = (kind: OvrPart["kind"], playerId: string) => ui.signed(sum(kind, playerId) / 2)

  return (
    <Sheet open={open} title={copy.ovr.title(ovrText(ovr10))} onClose={onClose}>
      <div className="musim-ovr">
        <p>{copy.ovr.intro}</p>
        <dl className="breakdown">
          {ROLES.map((role) => {
            const playerId = state.slots[role]
            if (playerId === null) return null
            const { name, rating } = findPlayer(catalog, playerId)
            const total = parts
              .filter((part) => part.playerId === playerId)
              .reduce((all, part) => all + part.value10, 0)
            const notes = [
              String(rating),
              sum("penalty", playerId) !== 0 && copy.ovr.penalty(points("penalty", playerId)),
              sum("form", playerId) !== 0 && copy.ovr.form(points("form", playerId)),
              sum("coach", playerId) !== 0 && copy.ovr.coachNote(points("coach", playerId)),
              sum("cap", playerId) !== 0 && copy.ovr.cap,
            ].filter(Boolean)
            return (
              <div key={role} className="breakdown__line">
                <dt>
                  <PlayerFace name={name} accent={role} size={32} />
                  <span>
                    {name} <span className="musim-note">{notes.join(", ")}</span>
                  </span>
                </dt>
                <dd>{total / 2}</dd>
              </div>
            )
          })}
          <div className="breakdown__line">
            <dt>{copy.ovr.chemistry}</dt>
            <dd>{signed10(sum("chemistry", null))}</dd>
          </div>
          {sum("coach", null) !== 0 && (
            <div className="breakdown__line">
              <dt>{copy.ovr.coach}</dt>
              <dd>{signed10(sum("coach", null))}</dd>
            </div>
          )}
        </dl>
      </div>
    </Sheet>
  )
}
