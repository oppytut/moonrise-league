import type { KeyboardEvent } from "react"
import "./tab-bar.css"

export interface TabItem<Id extends string> {
  id: Id
  label: string
}

export interface TabBarProps<Id extends string> {
  label: string
  idBase: string
  tabs: readonly TabItem<Id>[]
  active: Id
  onSelect: (id: Id) => void
}

export const tabIds = (idBase: string, id: string) => ({ tab: `${idBase}-tab-${id}`, panel: `${idBase}-panel-${id}` })

export function TabBar<Id extends string>({ label, idBase, tabs, active, onSelect }: TabBarProps<Id>) {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = tabs.findIndex((tab) => tab.id === active)
    const targets: Partial<Record<string, number>> = {
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      Home: 0,
      End: tabs.length - 1,
    }
    const target = targets[event.key]
    const next = target === undefined ? undefined : tabs[(target + tabs.length) % tabs.length]
    if (!next) return
    event.preventDefault()
    onSelect(next.id)
    document.getElementById(tabIds(idBase, next.id).tab)?.focus()
  }

  return (
    <div className="tab-bar" role="tablist" aria-label={label} onKeyDown={move}>
      {tabs.map(({ id, label: text }) => (
        <button
          key={id}
          type="button"
          role="tab"
          className="tab-bar__tab"
          id={tabIds(idBase, id).tab}
          aria-selected={id === active}
          aria-controls={id === active ? tabIds(idBase, id).panel : undefined}
          tabIndex={id === active ? 0 : -1}
          onClick={() => onSelect(id)}
        >
          <span>{text}</span>
        </button>
      ))}
    </div>
  )
}
