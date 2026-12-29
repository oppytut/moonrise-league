import type { ReactNode } from "react"
import "./action-bar.css"

export interface ActionBarProps {
  children: ReactNode
  hint?: ReactNode | undefined
}

export function ActionBar({ children, hint }: ActionBarProps) {
  return (
    <div className="action-bar">
      {hint && <div className="action-bar__hint">{hint}</div>}
      <div className="action-bar__actions">{children}</div>
    </div>
  )
}
