import type { OvrPart, PlayerOption, Role, RunState, Slot } from "@moonrise/engine"
import type { RoutePath } from "../router.tsx"
import type { RunReading } from "../run.ts"

export function redirectFor(reading: Pick<RunReading, "status" | "state">): RoutePath | null {
  switch (reading.status) {
    case "loading":
    case "failed":
      return null
    case "none":
    case "blocked":
      return "/"
    case "ready":
      return reading.state ? screenOfState(reading.state) : null
  }
}

function screenOfState({ phase, config }: Pick<RunState, "phase" | "config">): RoutePath | null {
  switch (phase) {
    case "spin":
    case "pick":
    case "coachSpin":
    case "coachTake":
    case "ready":
      return config.mode === "practice" ? "/latihan" : null
    case "build":
      return "/latihan"
    case "between":
    case "midOffer":
    case "midPick":
    case "done":
      return "/musim"
  }
}

export const ownRoleOpen = (option: Pick<PlayerOption, "slots">, role: Role): boolean =>
  option.slots.some(({ slot }) => slot === role)

export function sortOptions(
  options: readonly PlayerOption[],
  roleOf: (playerId: string) => Role,
): readonly PlayerOption[] {
  const rank = (option: PlayerOption): number => {
    if (option.blocked !== null) return 2
    return ownRoleOpen(option, roleOf(option.playerId)) ? 0 : 1
  }
  return options.toSorted((a, b) => rank(a) - rank(b))
}

export const tapSlot = (option: Pick<PlayerOption, "slots">, role: Role): Slot | null =>
  ownRoleOpen(option, role) ? role : null

export interface StarterRow {
  readonly playerId: string
  /** Null while ratings are hidden. */
  readonly rating: number | null
  readonly penalty: number
  readonly cap: number
}

export interface OvrSummary {
  /** Null until five starters have a visible rating. */
  readonly total10: number | null
  readonly average10: number | null
  readonly chemistry10: number
  readonly chemistryPoints: number
  readonly starters: readonly StarterRow[]
}

const STARTERS = 5

/** Regroups the parts that ovrParts() returns for the current team; every value comes from the engine. */
export function summarizeOvr(parts: readonly OvrPart[], starterIds: readonly string[]): OvrSummary {
  const sum = (list: readonly OvrPart[]): number => list.reduce((total, part) => total + part.value10, 0)
  const starters = starterIds.map((playerId): StarterRow => {
    const own = parts.filter((part) => part.playerId === playerId)
    const value = (kind: OvrPart["kind"]): number => sum(own.filter((part) => part.kind === kind)) / 2
    const rated = own.some((part) => part.kind === "player")
    return { playerId, rating: rated ? value("player") : null, penalty: value("penalty"), cap: value("cap") }
  })
  const chemistry10 = sum(parts.filter((part) => part.kind === "chemistry"))
  const complete = starters.length === STARTERS && starters.every(({ rating }) => rating !== null)
  return {
    total10: complete ? sum(parts) : null,
    average10: complete ? sum(parts) - chemistry10 : null,
    chemistry10,
    chemistryPoints: chemistry10 / 5,
    starters,
  }
}

export const formatTenths = (value10: number): string => `${Math.trunc(value10 / 10)},${Math.abs(value10 % 10)}`
