import { type Catalog, findPlayer, type OvrPart, type Role, type RunState } from "@moonrise/engine"
import { useEffect, useMemo, useRef } from "react"
import { season as copy } from "../copy/id/season.ts"
import { ui } from "../copy/id/ui.ts"
import { ovrText, signed10 } from "../format.ts"
import { Button } from "../ui/button.tsx"
import { Sheet } from "../ui/sheet.tsx"
import { formOf, type SwapOffer, swapReasons } from "./model.ts"
import { Score } from "./score.tsx"
import "./sheets.css"

export interface CheckpointSheetProps {
  readonly open: boolean
  readonly offers: readonly SwapOffer[]
  readonly state: RunState
  readonly catalog: Catalog
  readonly parts: readonly OvrPart[]
  readonly onSwap: (role: Role) => void
  readonly onKeep: () => void
}

export function CheckpointSheet(props: CheckpointSheetProps) {
  const { open, offers, state, catalog, parts, onSwap, onKeep } = props
  const explained = useMemo(
    () => (open ? offers.map((offer) => ({ offer, reasons: swapReasons(state, catalog, offer) })) : []),
    [open, offers, state, catalog],
  )
  const body = useRef<HTMLDivElement>(null)

  // The sheet opens by itself, so the focus starts at what it says and not at the button that closes it.
  useEffect(() => {
    const title = open ? body.current?.closest("dialog")?.querySelector("h2") : null
    if (!title) return
    title.tabIndex = -1
    title.focus()
  }, [open])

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
      <div ref={body} className="musim-swaps">
        <p>{copy.swap.intro}</p>
        <ul>
          {explained.map(({ offer: { role, inId, outId, gain10 }, reasons }) => {
            const { inForm, inPenalty, outPenalty, chemistry10, coach10 } = reasons
            const incoming = findPlayer(catalog, inId)
            const outgoing = findPlayer(catalog, outId)
            return (
              <li key={role} className="musim-swap">
                <p className="musim-swap__head">
                  <span>{ui.slotName[role]}</span>
                  <strong className="num">{copy.swap.gain(ovrText(gain10))}</strong>
                </p>
                <p className="musim-swap__player" data-way="in">
                  <span className="musim-swap__way">{copy.swap.incoming}</span>
                  <Name name={incoming.name} penalty={inPenalty} />
                  <Score rating={incoming.rating} form={inForm} />
                </p>
                <p className="musim-swap__player" data-way="out">
                  <span className="musim-swap__way">{copy.swap.outgoing}</span>
                  <Name name={outgoing.name} penalty={outPenalty} />
                  <Score rating={outgoing.rating} form={formOf(parts, outId)} />
                </p>
                {chemistry10 !== 0 && <p className="musim-note">{copy.swap.chemistry(signed10(chemistry10))}</p>}
                {coach10 !== 0 && <p className="musim-note">{copy.swap.coach(signed10(coach10))}</p>}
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

function Name({ name, penalty }: { name: string; penalty: 0 | -1 | -10 }) {
  return (
    <span>
      <strong>{name}</strong>
      {penalty !== 0 && <span className="musim-swap__penalty">{ui.penalty(penalty)}</span>}
    </span>
  )
}
