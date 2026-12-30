import { PLAYOFF_TEAMS } from "@moonrise/engine"
import type { SeasonSummary } from "../store/records.ts"

export type Verdict =
  "perfect" | "winless" | "double" | "eventChampion" | "champion" | "finalist" | "playoffs" | "missed"

export function verdictOf({ place, eventPlace, won, lost }: SeasonSummary): Verdict {
  if (lost === 0 && won > 0) return "perfect"
  if (won === 0) return "winless"
  const champion = place[0] === 1
  const eventChampion = eventPlace?.[0] === 1
  if (champion && eventChampion) return "double"
  if (eventChampion) return "eventChampion"
  if (champion) return "champion"
  if (place[0] === 2) return "finalist"
  return place[0] <= PLAYOFF_TEAMS ? "playoffs" : "missed"
}
