import { type CSSProperties, useId } from "react"
import { seedHash } from "./seed-hash.ts"
import "./team-crest.css"

export type CrestTone = "you" | "opponent" | "neutral"

export interface TeamCrestProps {
  /** The code of the team, 2 to 4 letters. */
  short: string
  /** What picks the design; give it only when `short` is not stable or not unique. */
  seed?: string | undefined
  tone: CrestTone
  size?: number | undefined
  className?: string | undefined
}

const shapes = {
  shield: "M24 2.5 43 7.5V25C43 35.5 35 42 24 46 13 42 5 35.5 5 25V7.5Z",
  hexagon: "M24 2 43.5 12.5V35.5L24 46 4.5 35.5V12.5Z",
  pennant: "M3.5 5H44.5L40.5 31 24 46 7.5 31Z",
  octagon: "M14.5 3.5H33.5L44.5 14.5V33.5L33.5 44.5H14.5L3.5 33.5V14.5Z",
} as const

const patterns = {
  chevrons: "M0 30 24 44 48 30V39L24 53 0 39ZM0-3 24 11 48-3V6L24 20 0 6Z",
  halves: "M24 0H48V48H24Z",
  slash: "M31 0H48L17 48H0Z",
  rays: "M24 30 12-4H20L24 30 28-4H36ZM24 30-4 2V12ZM24 30 52 2V12ZM24 30-4 24V36ZM24 30 52 24V36ZM24 30 10 52H19ZM24 30 38 52H29Z",
} as const

const SHAPES = Object.values(shapes)
const PATTERNS = Object.values(patterns)
const ACCENTS = 6

/** Chosen so that the clubs of the sample data all get a design of their own; any other value is as correct. */
const SALT = 4142
const MAX_LETTERS = 4

export interface CrestVariant {
  readonly shape: number
  readonly pattern: number
  readonly accent: number
}

export function crestVariant(seed: string): CrestVariant {
  const hash = seedHash(seed, SALT)
  return {
    shape: hash % SHAPES.length,
    pattern: (hash >>> 8) % PATTERNS.length,
    accent: (hash >>> 16) % ACCENTS,
  }
}

export function crestMonogram(short: string): string {
  const letters = Array.from(short.toUpperCase().replaceAll(/[^\p{L}\p{N}]/gu, ""))
  return letters.slice(0, MAX_LETTERS).join("") || "?"
}

/** Always shown beside the name of its team, so assistive technology skips it. */
export function TeamCrest({ short, seed, tone, size = 28, className }: TeamCrestProps) {
  const monogram = crestMonogram(short)
  const variant = crestVariant(seed ?? short)
  const style: CSSProperties & Record<`--${string}`, string> = { "--crest-size": `${size}px` }
  return (
    <span
      className={className ? `team-crest ${className}` : "team-crest"}
      data-tone={tone}
      data-accent={tone === "you" ? undefined : variant.accent}
      data-letters={Array.from(monogram).length}
      data-monogram={monogram}
      style={style}
      aria-hidden="true"
    >
      {tone === "you" ? <FullMoon /> : <Club {...variant} />}
    </span>
  )
}

function Club({ shape, pattern }: CrestVariant) {
  const clip = useId()
  const outline = SHAPES[shape]
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <clipPath id={clip}>
        <path d={outline} />
      </clipPath>
      <path className="team-crest__field" d={outline} />
      <path className="team-crest__pattern" d={PATTERNS[pattern]} clipPath={`url(#${clip})`} />
      <path className="team-crest__rim" d={outline} />
    </svg>
  )
}

function FullMoon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle className="team-crest__rim" cx="24" cy="24" r="22.5" />
      <circle className="team-crest__moon" cx="24" cy="24" r="19.5" />
      <path className="team-crest__dusk" d="M36.5 9A19.5 19.5 0 1 1 9 36.5 22.5 22.5 0 0 0 36.5 9Z" />
      <path
        className="team-crest__crater"
        d="M17 7.5A3.4 3.4 0 1 1 17 14.3 3.4 3.4 0 0 1 17 7.5ZM28 7A1.9 1.9 0 1 1 28 10.8 1.9 1.9 0 0 1 28 7ZM21 34.5A3.4 3.4 0 1 1 21 41.3 3.4 3.4 0 0 1 21 34.5ZM31 35A1.8 1.8 0 1 1 31 38.6 1.8 1.8 0 0 1 31 35Z"
      />
    </svg>
  )
}
