import type { Role } from "@moonrise/engine"
import type { ReactNode } from "react"

export interface RoleGlyphProps {
  roleId: Role
  size?: number | undefined
  label?: string | undefined
}

const shapes: Readonly<Record<Role, ReactNode>> = {
  EXP: <path d="M8 .5 10.3 3.4V9.4H13.5V11.6H9.1V15.5H6.9V11.6H2.5V9.4H5.7V3.4Z" />,
  JGL: (
    <path
      d="M5.6 .4C5.6 5.6 4 9.6 .4 12.8 1.6 8.4 3 4 5.6 .4ZM11 1.2C11.4 7.2 9.4 12 5 15.6 6.4 10.2 8 5.2 11 1.2ZM15.4 3.8C16 8.2 14.6 11.8 11 14.6 11.8 10.6 13 6.8 15.4 3.8Z"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
  ),
  MID: <path d="M8 .4 10 6 15.6 8 10 10 8 15.6 6 10 .4 8 6 6Z" />,
  GOLD: (
    <>
      <circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M7.1 0H8.9V4H7.1ZM7.1 12H8.9V16H7.1ZM0 7.1H4V8.9H0ZM12 7.1H16V8.9H12Z" />
      <circle cx="8" cy="8" r="1.2" />
    </>
  ),
  ROAM: (
    <path
      d="M8 1.4 14 3.6V8C14 11.4 11.6 13.4 8 14.9 4.4 13.4 2 11.4 2 8V3.6Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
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
      {shapes[roleId]}
    </svg>
  )
}
