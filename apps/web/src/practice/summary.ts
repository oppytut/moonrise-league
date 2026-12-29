import type { OvrPart } from "@moonrise/engine"

export interface HiddenOvr {
  /** In tenths of OVR, like every `value10`. */
  readonly chemistry10: number
  readonly penalty10: number
  readonly penalties: readonly { readonly playerId: string; readonly value10: number }[]
}

/** Groups what `ovrParts()` may show while ratings are hidden. */
export function hiddenOvr(parts: readonly OvrPart[]): HiddenOvr {
  const penalties = parts.flatMap(({ kind, playerId, value10 }) =>
    kind === "penalty" && playerId !== null ? [{ playerId, value10 }] : [],
  )
  return {
    chemistry10: parts.find(({ kind }) => kind === "chemistry")?.value10 ?? 0,
    penalty10: penalties.reduce((sum, { value10 }) => sum + value10, 0),
    penalties,
  }
}

/** Tenths as Indonesian readers write them: 15 becomes "+1,5" and nothing is "0,0". */
export function signed10(value10: number): string {
  const sign = value10 < 0 ? "\u2212" : value10 > 0 ? "+" : ""
  const size = Math.abs(value10)
  return `${sign}${Math.trunc(size / 10)},${size % 10}`
}
