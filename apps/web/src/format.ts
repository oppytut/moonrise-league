export function ovrText(ovr10: number): string {
  return `${Math.trunc(ovr10 / 10)},${Math.abs(ovr10 % 10)}`
}

export function signed10(value10: number): string {
  const sign = value10 < 0 ? "\u2212" : value10 > 0 ? "+" : ""
  return `${sign}${ovrText(Math.abs(value10))}`
}
