import { Info, TriangleAlert, X } from "lucide-react"
import type { ReactNode } from "react"
import { ui } from "../copy/id/ui.ts"
import "./notice.css"

export interface NoticeProps {
  tone?: "info" | "warning" | undefined
  title?: string | undefined
  children: ReactNode
  action?: ReactNode | undefined
  onDismiss?: (() => void) | undefined
}

export function Notice({ tone = "info", title, children, action, onDismiss }: NoticeProps) {
  const Icon = tone === "warning" ? TriangleAlert : Info
  return (
    <div className="notice" data-tone={tone} role={tone === "warning" ? "alert" : "status"}>
      <Icon className="notice__icon" aria-hidden size={20} />
      <div className="notice__text">
        {title && <strong>{title}</strong>}
        <div>{children}</div>
        {action && <div className="notice__action">{action}</div>}
      </div>
      {onDismiss && (
        <button type="button" className="notice__close" aria-label={ui.close} onClick={onDismiss}>
          <X aria-hidden size={20} />
        </button>
      )}
    </div>
  )
}
