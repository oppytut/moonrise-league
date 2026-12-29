import { Info, X } from "lucide-react"
import { type ReactNode, useId } from "react"
import { ui } from "../copy/id/ui.ts"
import "./stat-chip.css"

export interface StatChipProps {
  label: string
  value: string
  children: ReactNode
  disabled?: boolean | undefined
}

export function StatChip({ label, value, children, disabled = false }: StatChipProps) {
  const id = useId()
  const titleId = `${id}-title`
  return (
    <>
      <button type="button" className="stat-chip" popoverTarget={id} disabled={disabled}>
        <span className="stat-chip__label">
          {label}
          <Info aria-hidden size="1em" />
        </span>
        <span className="stat-chip__value num">{value}</span>
      </button>
      <div id={id} popover="auto" className="popover" role="dialog" aria-labelledby={titleId}>
        <div className="popover__head">
          <h3 id={titleId}>
            {label} <span className="num">{value}</span>
          </h3>
          <button
            type="button"
            className="popover__close"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label={ui.close}
          >
            <X aria-hidden size={20} />
          </button>
        </div>
        <div className="popover__body">{children}</div>
      </div>
    </>
  )
}
