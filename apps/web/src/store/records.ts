import type { Action, Catalog, Mode, Place, RunConfig, Slot } from "@moonrise/engine"
import {
  isCount,
  isFields,
  isPlace,
  isSlot,
  isText,
  isTextOrNull,
  isTime,
  parseAction,
  parseAll,
  parseConfig,
} from "./guards.ts"

export interface SavedRun {
  readonly v: 1
  readonly savedAt: number
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly name: string
  readonly watched: number
}

export interface RosterEntry {
  readonly slot: Slot | "COACH"
  readonly name: string
  readonly team: string
}

export interface SeasonSummary {
  readonly mode: Mode
  readonly kind: Catalog["kind"]
  readonly season: string
  readonly place: Place
  readonly eventPlace: Place | null
  readonly won: number
  readonly lost: number
  readonly ovr10: number
  readonly mvp: string | null
  readonly roster: readonly RosterEntry[]
  readonly moons: readonly boolean[]
  readonly digest: string
}

export interface HistoryEntry {
  readonly v: 1
  readonly finishedAt: number
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly name: string
  readonly summary: SeasonSummary
}

export interface Settings {
  readonly v: 1
  readonly speed: 1 | 2 | 4
  readonly highlights: boolean
}

export type Parsed<T> =
  { readonly kind: "ok"; readonly value: T } | { readonly kind: "newer" } | { readonly kind: "invalid" }

export interface ParsedHistory {
  readonly entries: readonly HistoryEntry[]
  readonly damaged: boolean
  readonly newer: boolean
}

const INVALID = { kind: "invalid" } as const
const NEWER = { kind: "newer" } as const

const isNewer = (value: unknown): boolean => isFields(value) && isCount(value.v) && value.v > 1

export const stagesPlayed = (actions: readonly Action[]): number => actions.filter(({ t }) => t === "play").length

export function parseRun(value: unknown): Parsed<SavedRun> {
  if (isNewer(value)) return NEWER
  if (!isFields(value) || value.v !== 1) return INVALID
  const { savedAt, name, watched } = value
  const config = parseConfig(value.config)
  const actions = parseAll(value.actions, parseAction)
  if (!isTime(savedAt) || !config || !actions || !isText(name) || !isCount(watched)) return INVALID
  if (watched > stagesPlayed(actions)) return INVALID
  return { kind: "ok", value: { v: 1, savedAt, config, actions, name, watched } }
}

function parseRosterEntry(value: unknown): RosterEntry | null {
  if (!isFields(value)) return null
  const { slot, name, team } = value
  return (slot === "COACH" || isSlot(slot)) && isText(name) && isText(team) ? { slot, name, team } : null
}

function parseSummary(value: unknown): SeasonSummary | null {
  if (!isFields(value)) return null
  const { mode, kind, season, place, eventPlace, won, lost, ovr10, mvp, moons, digest } = value
  const roster = parseAll(value.roster, parseRosterEntry)
  if (mode !== "normal" && mode !== "hard") return null
  if (kind !== "sample" && kind !== "real") return null
  if (!isPlace(place) || (eventPlace !== null && !isPlace(eventPlace))) return null
  if (!isCount(won) || !isCount(lost) || !isCount(ovr10)) return null
  if (!isText(season) || !isTextOrNull(mvp) || !roster || !isText(digest)) return null
  if (!Array.isArray(moons) || !moons.every((moon) => typeof moon === "boolean")) return null
  return { mode, kind, season, place, eventPlace, won, lost, ovr10, mvp, roster, moons, digest }
}

function parseEntry(value: unknown): HistoryEntry | null {
  if (!isFields(value) || value.v !== 1) return null
  const { finishedAt, name } = value
  const config = parseConfig(value.config)
  const actions = parseAll(value.actions, parseAction)
  const summary = parseSummary(value.summary)
  if (!isTime(finishedAt) || !config || config.mode === "practice" || !actions || !isText(name) || !summary) return null
  return { v: 1, finishedAt, config, actions, name, summary }
}

/** One damaged or newer entry never hides the seasons that can still be read. */
export function parseHistory(value: unknown): ParsedHistory {
  if (!Array.isArray(value)) {
    const newer = isNewer(value)
    return { entries: [], damaged: !newer, newer }
  }
  const known = value.filter((item) => !isNewer(item))
  const entries = known.map(parseEntry).filter((entry) => entry !== null)
  return { entries, damaged: entries.length < known.length, newer: known.length < value.length }
}

export function parseSettings(value: unknown): Parsed<Settings> {
  if (isNewer(value)) return NEWER
  if (!isFields(value) || value.v !== 1) return INVALID
  const { speed, highlights } = value
  if ((speed !== 1 && speed !== 2 && speed !== 4) || typeof highlights !== "boolean") return INVALID
  return { kind: "ok", value: { v: 1, speed, highlights } }
}
