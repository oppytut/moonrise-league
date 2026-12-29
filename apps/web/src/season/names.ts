import { type Catalog, ME, type RunState } from "@moonrise/engine"
import type { BroadcastNames } from "../broadcast/model.ts"
import { season as copy } from "../copy/id/season.ts"

const SHORT_LENGTH = 4

/** The scoreboard needs a code for "me" like the three letters of a catalog team. */
export function myShort(name: string): string {
  const letters = name.replaceAll(/[^\p{L}\p{N}]/gu, "")
  return letters.length < 2 ? copy.myShort : letters.slice(0, SHORT_LENGTH).toUpperCase()
}

export function seasonNames(catalog: Catalog, coachId: RunState["coachId"], owner: string): BroadcastNames {
  const teams = Object.fromEntries(catalog.teams.map(({ id, name, short }) => [id, { name, short }]))
  const players = Object.fromEntries(
    catalog.teams.flatMap((team) => team.players.map(({ id, name }) => [id, name] as const)),
  )
  const coach = catalog.teams.find((team) => team.coach.id === coachId)?.coach.name ?? null
  return { teams: { ...teams, [ME]: { name: copy.myTeam(owner), short: myShort(owner) } }, players, coach }
}
