export const SPIN_DELAYS_MS: readonly number[] = [70, 70, 75, 80, 90, 100, 115, 135, 160, 190, 230, 280]
export const LAND_HOLD_MS = 700

// The result is left out of the flashing codes, so it first appears when the wheel lands.
export function flickerCodes(codes: readonly string[], result: string): readonly string[] {
  return [...new Set(codes)].filter((code) => code !== result)
}
