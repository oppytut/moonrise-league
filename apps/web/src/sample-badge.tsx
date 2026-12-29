import { useCatalog } from "./catalog.ts"
import { sampleBadge } from "./copy/id/sample-badge.ts"
import "./sample-badge.css"

export function SampleBadge() {
  const state = useCatalog()
  if (state.status !== "ready" || state.catalog.kind !== "sample") return null
  return <span className="sample-badge">{sampleBadge.label}</span>
}
