import { X } from "lucide-react"
import { type MouseEvent, type ReactNode, type SyntheticEvent, useEffect, useId, useRef } from "react"
import { ui } from "../copy/id/ui.ts"
import "./sheet.css"

export interface SheetProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode | undefined
}

export function Sheet({ open, title, onClose, children, footer }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    element.showModal()
    return () => element.close()
  }, [open])

  // Escape closes the dialog natively. Closes caused by `open={false}` or a re-run effect are ignored.
  const closedByUser = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (open && !event.currentTarget.open) onClose()
  }
  const clickedBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) onClose()
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard way out is Escape, which dialog provides
    <dialog ref={dialog} className="sheet" aria-labelledby={titleId} onClose={closedByUser} onClick={clickedBackdrop}>
      <div className="sheet__panel">
        <header className="sheet__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="sheet__close" aria-label={ui.close} onClick={onClose}>
            <X aria-hidden size={24} />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
        {footer && <footer className="sheet__foot">{footer}</footer>}
      </div>
    </dialog>
  )
}
