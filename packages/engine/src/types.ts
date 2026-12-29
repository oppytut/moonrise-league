export const ENGINE_VERSION = "1.0.0"
export const ROLES: readonly Role[] = ["EXP", "JGL", "MID", "GOLD", "ROAM"]
export const HARD_BUDGET = 40
export const MAX_REROLLS = 2

export type Role = "EXP" | "JGL" | "MID" | "GOLD" | "ROAM"
export type Slot = Role | "SUB"
export type Mode = "normal" | "hard" | "practice"
export type SkillId =
  | "fast_start"
  | "closer"
  | "giant_slayer"
  | "playoff_mode"
  | "bounce_back"
  | "steady_hand"
  | "talent_scout"
  | "world_stage"

export interface PlayerEntry {
  readonly id: string
  readonly personId: string
  readonly name: string
  readonly teamId: string
  readonly role: Role
  readonly alt: readonly Role[]
  readonly rating: number
  readonly starter: boolean
}

export interface CoachEntry {
  readonly id: string
  readonly personId: string
  readonly name: string
  readonly teamId: string
  readonly skill: SkillId | null
}

export interface TeamSeason {
  readonly id: string
  readonly orgId: string
  readonly seasonId: string
  readonly name: string
  readonly short: string
  readonly region: string
  readonly record: { readonly w: number; readonly l: number } | null
  readonly players: readonly PlayerEntry[]
  readonly coach: CoachEntry
}

export interface SeasonEntry {
  readonly id: string
  readonly leagueId: string
  readonly number: number
  readonly year: number
  readonly teamIds: readonly string[]
  readonly event: {
    readonly name: string
    readonly format: "de8"
    readonly inviteeIds: readonly string[]
  }
}

export interface Catalog {
  readonly schema: 1
  readonly version: string
  readonly kind: "sample" | "real"
  readonly leagues: readonly { readonly id: string; readonly name: string }[]
  readonly seasons: readonly SeasonEntry[]
  readonly teams: readonly TeamSeason[]
}

export interface RunConfig {
  readonly mode: Mode
  readonly draftSeed: string
  readonly seasonSeed: string
  readonly engineVersion: string
  readonly catalogVersion: string
}

export type Action =
  | { readonly t: "league"; readonly seasonId: string; readonly teamId: string }
  | { readonly t: "spin" }
  | { readonly t: "reroll" }
  | { readonly t: "pick"; readonly playerId: string; readonly slot: Slot }
  | { readonly t: "undo" }
  | { readonly t: "takeCoach"; readonly coachId: string }
  | { readonly t: "set"; readonly slot: Slot; readonly playerId: string | null }
  | { readonly t: "setCoach"; readonly coachId: string | null }
  | { readonly t: "start" }
  | { readonly t: "play" }
  | { readonly t: "swap"; readonly role: Role }
  | { readonly t: "midSpin" }
  | { readonly t: "midPick"; readonly playerId: string; readonly slot: Slot }
  | { readonly t: "midSkip" }

export type Phase =
  "spin" | "pick" | "coachSpin" | "coachTake" | "build" | "ready" | "between" | "midOffer" | "midPick" | "done"

export type GameEvent =
  | {
      readonly k: "kill"
      readonly at: number
      readonly fight: number
      readonly side: 0 | 1
      readonly killer: Role
      readonly victim: Role
      readonly assists: readonly Role[]
    }
  | { readonly k: "turtle" | "lord" | "tower" | "base"; readonly at: number; readonly side: 0 | 1 }

export interface GameResult {
  readonly no: number
  readonly winner: 0 | 1
  readonly tone: "stomp" | "normal" | "close" | "comeback"
  readonly seconds: number
  readonly events: readonly GameEvent[]
  readonly mvp: Role
}

export interface SeriesResult {
  readonly id: string
  readonly stageId: string
  readonly teamIds: readonly [string, string]
  readonly ovr10: readonly [number, number]
  readonly lineups: readonly [Readonly<Record<Role, string>>, Readonly<Record<Role, string>>]
  readonly bestOf: 1 | 3 | 5 | 7
  readonly games: readonly GameResult[]
  readonly winner: 0 | 1
}

export type Place = readonly [best: number, worst: number]

export interface Standing {
  readonly teamId: string
  readonly won: number
  readonly lost: number
  readonly gameDiff: number
  readonly decidedBy: "wins" | "games" | "headToHead" | "headToHeadGames" | "draw"
}

export interface RunState {
  readonly config: RunConfig
  readonly phase: Phase
  readonly seasonId: string
  readonly replacedTeamId: string
  readonly counters: { readonly wheel: number; readonly coach: number; readonly mid: number }
  readonly rerolls: number
  readonly offer: string | null
  readonly slots: Readonly<Record<Slot, string | null>>
  readonly coachId: string | null
  readonly undo: { readonly slot: Slot; readonly offer: string } | null
  readonly stage: string | null
  readonly series: readonly SeriesResult[]
  readonly table: readonly Standing[]
  readonly league: Readonly<Record<string, Place>>
  readonly event: Readonly<Record<string, Place>>
}

export interface PlayerOption {
  readonly playerId: string
  readonly slots: readonly { readonly slot: Slot; readonly penalty: 0 | -1 | -10 }[]
  readonly blocked: "person" | "budget" | null
  readonly rating: number | null
  readonly price: number | null
  readonly label: "top" | "mid" | "base" | null
}

export interface Legal {
  readonly actions: readonly Action["t"][]
  readonly options: readonly PlayerOption[]
  readonly swaps: readonly { readonly role: Role; readonly gain10: number }[]
  readonly budget: number | null
  readonly openSlots: readonly Slot[]
}

export interface OvrPart {
  readonly kind: "player" | "penalty" | "form" | "cap" | "chemistry" | "cohesion" | "coach"
  readonly playerId: string | null
  readonly value10: number
}

export interface PlayerStat {
  readonly teamId: string
  readonly playerId: string
  readonly role: Role
  readonly games: number
  readonly kills: number
  readonly deaths: number
  readonly assists: number
  readonly mvps: number
}
