import { type Action, type Place, ROLES, type Role, type RunConfig, type Slot } from "@moonrise/engine"

export type Fields = Readonly<Record<string, unknown>>

export const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value)
export const isText = (value: unknown): value is string => typeof value === "string"
export const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value)
export const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0
export const isTime = (value: unknown): value is number => Number.isFinite(value) && Number(value) >= 0
export const isRole = (value: unknown): value is Role => ROLES.some((role) => role === value)
export const isSlot = (value: unknown): value is Slot => value === "SUB" || isRole(value)
export function isPlace(value: unknown): value is Place {
  if (!Array.isArray(value) || value.length !== 2) return false
  const [best, worst]: readonly unknown[] = value
  return isCount(best) && isCount(worst) && best >= 1 && best <= worst
}

const isSeed = (value: unknown): value is string => isText(value) && /^[A-Za-z0-9_-]{1,64}$/.test(value)

/** Parses every item, or gives null when one of them is not acceptable. */
export function parseAll<T>(value: unknown, parse: (item: unknown) => T | null): readonly T[] | null {
  if (!Array.isArray(value)) return null
  const items: T[] = []
  for (const raw of value) {
    const item = parse(raw)
    if (item === null) return null
    items.push(item)
  }
  return items
}

export function parseConfig(value: unknown): RunConfig | null {
  if (!isFields(value)) return null
  const { mode, draftSeed, seasonSeed, engineVersion, catalogVersion } = value
  if (mode !== "normal" && mode !== "hard" && mode !== "practice") return null
  if (!isSeed(draftSeed) || !isSeed(seasonSeed) || !isText(engineVersion) || !isText(catalogVersion)) return null
  return { mode, draftSeed, seasonSeed, engineVersion, catalogVersion }
}

type ActionType = Action["t"]

// Typed over every action, so an action added to the engine does not compile until it can be read back.
const ACTIONS: { readonly [T in ActionType]: (fields: Fields) => Extract<Action, { t: T }> | null } = {
  league: ({ seasonId, teamId }) => (isText(seasonId) && isText(teamId) ? { t: "league", seasonId, teamId } : null),
  spin: () => ({ t: "spin" }),
  reroll: () => ({ t: "reroll" }),
  pick: ({ playerId, slot }) => (isText(playerId) && isSlot(slot) ? { t: "pick", playerId, slot } : null),
  undo: () => ({ t: "undo" }),
  takeCoach: ({ coachId }) => (isText(coachId) ? { t: "takeCoach", coachId } : null),
  set: ({ slot, playerId }) => (isSlot(slot) && isTextOrNull(playerId) ? { t: "set", slot, playerId } : null),
  setCoach: ({ coachId }) => (isTextOrNull(coachId) ? { t: "setCoach", coachId } : null),
  start: () => ({ t: "start" }),
  play: () => ({ t: "play" }),
  swap: ({ role }) => (isRole(role) ? { t: "swap", role } : null),
  midSpin: () => ({ t: "midSpin" }),
  midPick: ({ playerId, slot }) => (isText(playerId) && isSlot(slot) ? { t: "midPick", playerId, slot } : null),
  midSkip: () => ({ t: "midSkip" }),
}

const isActionType = (value: unknown): value is ActionType => isText(value) && Object.hasOwn(ACTIONS, value)

export const parseAction = (value: unknown): Action | null =>
  isFields(value) && isActionType(value.t) ? ACTIONS[value.t](value) : null
