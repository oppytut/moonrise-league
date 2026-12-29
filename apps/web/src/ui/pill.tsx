import { Check } from "lucide-react"
import type { ReactNode } from "react"
import "./pill.css"

export interface PillProps {
  selected: boolean
  onSelect: () => void
  disabled?: boolean | undefined
  children: ReactNode
}

export function Pill({ selected, onSelect, disabled = false, children }: PillProps) {
  return (
    <button type="button" className="pill" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
      <span className="pill-face">
        {selected && <Check aria-hidden size={16} strokeWidth={3} />}
        {children}
      </span>
    </button>
  )
}
