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
