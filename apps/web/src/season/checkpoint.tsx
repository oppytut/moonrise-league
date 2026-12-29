import { type Catalog, findPlayer, type OvrPart, type Role, type RunState } from "@moonrise/engine"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { ovrText } from "../broadcast/model.ts"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { Button } from "../ui/button.tsx"
import { FormArrow } from "../ui/form-arrow.tsx"
import { Rating } from "../ui/rating.tsx"
import { Sheet } from "../ui/sheet.tsx"
import { formOf, type SwapOffer } from "./model.ts"
import "./sheets.css"

export interface CheckpointSheetProps {
  readonly open: boolean
  readonly offers: readonly SwapOffer[]
  readonly state: RunState
  readonly catalog: Catalog
  readonly parts: readonly OvrPart[]
  readonly reserveForm: number | null
  readonly onSwap: (role: Role) => void
  readonly onKeep: () => void
}

export function CheckpointSheet(props: CheckpointSheetProps) {
  const { open, offers, state, catalog, parts, reserveForm, onSwap, onKeep } = props
  return (
    <Sheet
      open={open}
      title={copy.swap.title}
      onClose={onKeep}
      footer={
        <Button block onClick={onKeep}>
          {copy.swap.keep}
        </Button>
      }
    >
      <div className="musim-swaps">
        <p>{copy.swap.intro}</p>
        <ul>
          {offers.map(({ role, inId, outId, gain10 }) => {
            const incoming = findPlayer(catalog, inId)
            const outgoing = findPlayer(catalog, outId)
            return (
              <li key={role} className="musim-swap">
                <p className="musim-swap__head">
                  <span>{ui.slotName[role]}</span>
                  <strong className="num">{copy.swap.gain(ovrText(gain10))}</strong>
                </p>
                <p className="musim-swap__player" data-way="in">
                  <ArrowUpRight aria-hidden size={18} />
                  <span className="musim-swap__way">{copy.swap.incoming}</span>
                  <strong>{incoming.name}</strong>
                  <Rating value={incoming.rating} />
                  {reserveForm !== null && <FormArrow steps={reserveForm} />}
                </p>
                <p className="musim-swap__player" data-way="out">
                  <ArrowDownRight aria-hidden size={18} />
                  <span className="musim-swap__way">{copy.swap.outgoing}</span>
                  <strong>{outgoing.name}</strong>
                  <Rating value={outgoing.rating} />
                  <FormArrow steps={formOf(parts, state.slots[role] ?? outId)} />
                </p>
                <Button
                  variant="primary"
                  block
                  aria-label={copy.swap.actionFor(incoming.name, role)}
                  onClick={() => onSwap(role)}
                >
                  {copy.swap.action}
                </Button>
              </li>
            )
          })}
        </ul>
      </div>
    </Sheet>
  )
}
