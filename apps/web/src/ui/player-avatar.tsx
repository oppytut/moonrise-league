import type { Slot } from "@moonrise/engine"
import type { CSSProperties } from "react"
import { seedHash } from "./seed-hash.ts"
import "./player-avatar.css"

export type AvatarAccent = Slot | "COACH"

export interface PlayerAvatarProps {
  name: string
  /** The slot whose color the medallion wears; without it the medallion is silver. */
  accent?: AvatarAccent | undefined
  size?: number | undefined
  className?: string | undefined
}

const patterns = [
  "M0 30 24 12 48 30V41L24 23 0 41Z",
  "M0 0H34L0 34ZM48 48H38L48 38Z",
  "M16 0H32V48H16Z",
  "M24 6 42 24 24 42 6 24ZM24 14 14 24 24 34 34 24Z",
  "M0 36H48V48H0ZM0 22H48V28H0Z",
  "M24 48 0 20V4L24 32 48 4V20Z",
] as const

/** Quarter turns around the middle. */
const turns = [undefined, "matrix(0 1 -1 0 48 0)", "matrix(-1 0 0 -1 48 48)", "matrix(0 -1 1 0 0 48)"] as const

export function avatarPattern(name: string): { readonly pattern: number; readonly turn: number } {
  const hash = seedHash(name)
  return { pattern: hash % patterns.length, turn: (hash >>> 8) % turns.length }
}

/** Two words give their first letters, one word its first two characters. */
export function initials(name: string): string {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const [first, second] = words.map((word) => Array.from(word))
  if (!first) return "?"
  const letters = second ? [first[0], second[0]] : first.slice(0, 2)
  return letters.join("").toUpperCase()
}

/** Always shown beside the name of its player, so assistive technology skips it. */
export function PlayerAvatar({ name, accent, size = 36, className }: PlayerAvatarProps) {
  const { pattern, turn } = avatarPattern(name)
  const style: CSSProperties & Record<`--${string}`, string> = { "--avatar-size": `${size}px` }
  return (
    <span
      className={className ? `player-avatar ${className}` : "player-avatar"}
      data-accent={accent}
      data-initials={initials(name)}
      style={style}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <g className="player-avatar__face">
          <path className="player-avatar__field" d="M0 0H48V48H0Z" />
          <path className="player-avatar__pattern" d={patterns[pattern]} transform={turns[turn]} />
        </g>
        <path
          className="player-avatar__rim"
          d="M24 2C36.2 2 46 11.8 46 24S36.2 46 24 46 2 36.2 2 24 11.8 2 24 2ZM24 5A19 19 0 1 0 24 43 19 19 0 1 0 24 5Z"
        />
        <path className="player-avatar__stud" d="M24 0 28 3.5 24 8 20 3.5ZM24 40 28 44.5 24 48 20 44.5Z" />
      </svg>
    </span>
  )
}
