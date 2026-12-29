import { type Action, type Catalog, findTeam, type Legal, type RunState } from "@moonrise/engine"
import { Play, RefreshCw, Square, Undo2 } from "lucide-react"
import { draft } from "../copy/id/draft.ts"
import { Button } from "../ui/button.tsx"
import { SLOTS } from "./team.ts"

export function draftHint(state: RunState, legal: Legal) {
  if (legal.budget !== null) return <HintStat label={draft.pick.budgetLeft} value={`${legal.budget}`} />
  const filled = SLOTS.filter((slot) => state.slots[slot] !== null).length
  if (filled === SLOTS.length) return null
  return <HintStat label={draft.pick.filled} value={`${filled}/${SLOTS.length}`} />
}

function HintStat({ label, value }: { label: string; value: string }) {
  return (
    <span className="draft__stat">
      <span>{label}</span>
      <span className="num">{value}</span>
    </span>
  )
}

export interface DraftActionsProps {
  readonly state: RunState
  readonly legal: Legal
  readonly revealing: boolean
  readonly onSpin: (t: "spin" | "reroll") => void
  readonly onStop: () => void
  readonly onAct: (action: Action) => void
  readonly catalog: Catalog
}

export function DraftActions({ state, legal, revealing, onSpin, onStop, onAct, catalog }: DraftActionsProps) {
  if (revealing)
    return (
      <Button variant="primary" data-focus="stop" onClick={onStop}>
        <Square aria-hidden size={16} fill="currentColor" />
        {draft.spin.stop}
      </Button>
    )

  const reroll = (
    <Button key="reroll" disabled={!legal.actions.includes("reroll")} onClick={() => onSpin("reroll")}>
      <RefreshCw aria-hidden size={18} />
      {draft.pick.reroll(state.rerolls)}
    </Button>
  )
  const undo = legal.actions.includes("undo") && (
    <Button key="undo" onClick={() => onAct({ t: "undo" })}>
      <Undo2 aria-hidden size={18} />
      {draft.pick.undo}
    </Button>
  )

  switch (state.phase) {
    case "spin":
    case "coachSpin":
      return (
        <>
          {undo}
          <Button key="spin" variant="primary" data-focus="next" onClick={() => onSpin("spin")}>
            {state.phase === "spin" ? draft.spin.action : draft.spin.coachAction}
          </Button>
        </>
      )
    case "pick":
      return reroll
    case "coachTake": {
      const coachId = state.offer === null ? null : findTeam(catalog, state.offer).coach.id
      return (
        <>
          {reroll}
          <Button
            key="take"
            variant="primary"
            disabled={coachId === null}
            onClick={() => coachId !== null && onAct({ t: "takeCoach", coachId })}
          >
            {draft.coach.take}
          </Button>
        </>
      )
    }
    case "ready":
      return (
        <Button key="start" variant="primary" onClick={() => onAct({ t: "start" })}>
          <Play aria-hidden size={18} fill="currentColor" />
          {draft.ready.start}
        </Button>
      )
    case "build":
    case "between":
    case "midOffer":
    case "midPick":
    case "done":
      return null
  }
}
