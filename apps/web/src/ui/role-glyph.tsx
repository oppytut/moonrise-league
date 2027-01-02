import type { Role } from "@moonrise/engine"
import type { ReactNode } from "react"

export interface RoleGlyphProps {
  roleId: Role
  size?: number | undefined
  label?: string | undefined
}

/** The half of an emblem that lies in shadow: the same ink, so it follows any text color. */
const SHADE = 0.58

/* Five solid emblems with one build: upright, mirrored, lit from the left, and ending in a point like a shield. */
const emblems: Readonly<Record<Role, ReactNode>> = {
  EXP: (
    <>
      <path d="M7 .4V2.6L5.6 3.6C4.4 2.6 3 1.9 1.4 1.7.2 4.9.3 8.1 1.8 11 3.2 9.9 4.6 9.2 6 9L7 9.8V13.4L8 15.8V.4Z" />
      <path
        d="M9 .4V2.6L10.4 3.6C11.6 2.6 13 1.9 14.6 1.7 15.8 4.9 15.7 8.1 14.2 11 12.8 9.9 11.4 9.2 10 9L9 9.8V13.4L8 15.8V.4Z"
        opacity={SHADE}
      />
    </>
  ),
  JGL: (
    <>
      <path d="M8 3.6 5.3 3.4 1.4.3.6 6.2 2.5 10 5.9 12.6 8 15.8V12L6.6 10.4 3.4 8.6 3.2 6.5 6.7 8.3 8 10Z" />
      <path
        d="M8 3.6 10.7 3.4 14.6.3 15.4 6.2 13.5 10 10.1 12.6 8 15.8V12L9.4 10.4 12.6 8.6 12.8 6.5 9.3 8.3 8 10Z"
        opacity={SHADE}
      />
    </>
  ),
  MID: (
    <>
      <path d="M8 .2 5 4.6.2 7.8 5 11 8 15.8V10.6L6.3 7.8 8 5Z" />
      <path d="M8 .2 11 4.6 15.8 7.8 11 11 8 15.8V10.6L9.7 7.8 8 5Z" opacity={SHADE} />
    </>
  ),
  GOLD: (
    <>
      <path d="M8 .2 6.6 2.3A5.9 5.9 0 0 0 2.3 6.6L.2 8 2.3 9.4A5.9 5.9 0 0 0 6.6 13.7L8 15.8V11.4A3.4 3.4 0 0 1 8 4.6Z" />
      <path
        d="M8 .2 9.4 2.3A5.9 5.9 0 0 1 13.7 6.6L15.8 8 13.7 9.4A5.9 5.9 0 0 1 9.4 13.7L8 15.8V11.4A3.4 3.4 0 0 0 8 4.6Z"
        opacity={SHADE}
      />
      <path d="M8 6 10 8 8 10 6 8Z" />
    </>
  ),
  ROAM: (
    <>
      <path d="M8 .3 1.3 2.7V7.6C1.3 11.4 4 14.1 8 15.8V11.9L4 8.6V5.6L8 8.9Z" />
      <path d="M8 .3 14.7 2.7V7.6C14.7 11.4 12 14.1 8 15.8V11.9L12 8.6V5.6L8 8.9Z" opacity={SHADE} />
    </>
  ),
}

export function RoleGlyph({ roleId, size = 16, label }: RoleGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      style={{ flex: "none" }}
      data-glyph={roleId}
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {emblems[roleId]}
    </svg>
  )
}
