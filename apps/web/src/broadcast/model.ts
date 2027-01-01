import type { PlayerStat, Role, SeriesResult, Standing } from "@moonrise/engine"

export type Speed = 1 | 2 | 4

export interface BroadcastSettings {
  readonly speed: Speed
  readonly highlights: boolean
}

export type FormSteps = Readonly<Record<Role, number>>

export interface BroadcastSeries {
  readonly result: SeriesResult
  /** Form step of each player in this stage, by side and role. */
  readonly form: readonly [FormSteps, FormSteps]
}

export interface BroadcastNames {
  /** By team id, the player's team under "me". */
  readonly teams: Readonly<Record<string, { readonly name: string; readonly short: string }>>
  /** By player id. */
  readonly players: Readonly<Record<string, string>>
  readonly coach: string | null
}

export interface BeforeAfter<T> {
  readonly before: readonly T[]
  readonly after: readonly T[]
}

export interface BroadcastProps {
  readonly stageId: string
  /** The season seed, for the map. */
  readonly seed: string
  /** The series of "me" in this stage, in order. */
  readonly series: readonly BroadcastSeries[]
  /** The other series of this stage. */
  readonly results: readonly SeriesResult[]
  readonly table: BeforeAfter<Standing>
  readonly stats: BeforeAfter<PlayerStat>
  readonly names: BroadcastNames
  readonly settings: BroadcastSettings
  readonly onSettingsChange: (settings: BroadcastSettings) => void
  /** Called once, when the stage has been shown to the end or skipped. */
  readonly onStageShown: () => void
  /** When given, a button appears after the stage is shown. */
  readonly onContinue?: (() => void) | undefined
}

export type Side = 0 | 1

export function mySide({ teamIds }: SeriesResult): Side {
  return teamIds[1] === "me" ? 1 : 0
}

export function teamName(names: BroadcastNames, teamId: string): { readonly name: string; readonly short: string } {
  return names.teams[teamId] ?? { name: teamId, short: teamId.slice(0, 4).toUpperCase() }
}

export function playerName(names: BroadcastNames, playerId: string): string {
  return names.players[playerId] ?? playerId
}

/** The engine notes on each row what ranks it below the row above, so the reason a team is ahead stands one row down. */
export function aheadReason(rows: readonly Standing[], index: number): Exclude<Standing["decidedBy"], "wins"> | null {
  const step = rows[index + 1]?.decidedBy
  return step === undefined || step === "wins" ? null : step
}

export function minutesText(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
}
