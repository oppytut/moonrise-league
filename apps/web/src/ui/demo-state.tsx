import type { ReactNode } from "react"
import "./demo-state.css"

export function DemoState({ name, focus, children }: { name: string; focus?: boolean; children: ReactNode }) {
  return (
    <section className={focus ? "demo-state demo-state--focus" : "demo-state"} aria-label={name}>
      <h2 className="demo-state__name">{name}</h2>
      {children}
    </section>
  )
}
