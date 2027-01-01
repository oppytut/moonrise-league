import { ui } from "../copy/id/ui.ts"
import "./moon-row.css"

export type MoonResult = "win" | "loss"

export interface MoonRowProps {
  total: number
  results: readonly MoonResult[]
  label?: string | undefined
}

/** Every row is laid out on the longest season, so a moon has the same size in a shorter one. */
const LONGEST_SEASON = 16

export function MoonRow({ total, results, label = ui.season }: MoonRowProps) {
  const played = results.slice(0, total)
  const won = played.filter((result) => result === "win").length
  const spoken = `${label}: ${ui.moons(won, played.length - won, total - played.length)}`
  return (
    <div
      className="moon-row"
      role="img"
      aria-label={spoken}
      style={{ gridTemplateColumns: `repeat(${Math.max(total, LONGEST_SEASON)}, minmax(0, 1.25rem))` }}
    >
      {Array.from({ length: total }, (_, match) => (
        <Moon key={match} state={played[match] ?? "pending"} />
      ))}
    </div>
  )
}

function Moon({ state }: { state: MoonResult | "pending" }) {
  return (
    <svg className="moon" data-state={state} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r={state === "win" ? 9 : state === "loss" ? 8 : 2.5} />
    </svg>
  )
}
