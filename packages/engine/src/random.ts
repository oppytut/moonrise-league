import { EngineError } from "./errors.ts"
import { hash32 } from "./hash.ts"

const SEED_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
const UINT32_RANGE = 4294967296
const WARM_UP_DRAWS = 12

export type PathPart = string | number

export interface Stream {
  readonly next: () => number
  readonly int: (n: number) => number
  readonly shuffle: <T>(items: readonly T[]) => T[]
}

export function stream(seed: string, ...path: readonly PathPart[]): Stream {
  if (!SEED_PATTERN.test(seed)) throw new EngineError("BAD_CONFIG", "seed must be 1 to 64 letters, digits, _ or -")
  const key = [seed, ...path].join("/")
  let a = hash32(key, 0x811c9dc5)
  let b = hash32(key, 0x9e3779b9)
  let c = hash32(key, 0x243f6a88)
  let d = 1

  const next = (): number => {
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) | 0
    return t >>> 0
  }
  for (let i = 0; i < WARM_UP_DRAWS; i++) next()

  const int = (n: number): number => {
    if (!Number.isInteger(n) || n < 1 || n > UINT32_RANGE)
      throw new EngineError("BAD_CONFIG", "int needs an integer from 1 to 4294967296")
    const limit = UINT32_RANGE - (UINT32_RANGE % n)
    let x = next()
    while (x >= limit) x = next()
    return x % n
  }

  const shuffle = <T>(items: readonly T[]): T[] => {
    const cells = items.map((value) => ({ value }))
    for (let i = cells.length - 1; i > 0; i--) {
      const j = int(i + 1)
      const picked = cells[j]
      const kept = cells[i]
      if (picked === undefined || kept === undefined) throw new RangeError("shuffle index outside the array")
      cells[i] = picked
      cells[j] = kept
    }
    return cells.map((cell) => cell.value)
  }

  return { next, int, shuffle }
}
