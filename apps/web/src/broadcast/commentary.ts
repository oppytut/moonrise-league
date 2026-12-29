import type { GameEvent, SeriesResult } from "@moonrise/engine"
import { eventLines } from "../copy/id/broadcast.ts"
import { type BroadcastNames, playerName, teamName } from "./model.ts"
import { pickLine } from "./progress.ts"

export function commentary(event: GameEvent, { teamIds, lineups }: SeriesResult, names: BroadcastNames): string {
  const team = teamName(names, teamIds[event.side]).short
  if (event.k !== "kill") return pickLine(event, eventLines[event.k])({ team, killer: "", victim: "" })
  const other = event.side === 0 ? 1 : 0
  const killer = playerName(names, lineups[event.side][event.killer])
  const victim = playerName(names, lineups[other][event.victim])
  return pickLine(event, eventLines.kill)({ team, killer, victim })
}
