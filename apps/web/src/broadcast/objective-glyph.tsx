import type { ReactNode } from "react"

export type Objective = "turtle" | "lord"

/* Seen from above and from the front, lit from the left like the emblems of the roles. */
const glyphs: Readonly<Record<Objective, ReactNode>> = {
  turtle: (
    <>
      <path d="M24 2C28 2 30.5 5 30 10H18C17.5 5 20 2 24 2ZM12 14 3 8C1.5 13 3 18 8 22ZM10 34 4 41C8 44 13 43 16 39Z" />
      <path d="M36 14 45 8C46.5 13 45 18 40 22ZM38 34 44 41C40 44 35 43 32 39Z" opacity="0.58" />
      <path d="M24 8 11.5 13.5 6.5 25 11.5 37 24 44Z" />
      <path d="M24 8 36.5 13.5 41.5 25 36.5 37 24 44Z" opacity="0.7" />
      <path
        className="bc-objective__cut"
        d="M24 17.5 31 21.5V30L24 34 17 30V21.5ZM24 17.5V8M31 21.5 36.5 13.5M31 30 36.5 37M24 34V44M17 30 11.5 37M17 21.5 11.5 13.5"
      />
    </>
  ),
  lord: (
    <>
      <path d="M17 21C7 21 1 12 4 1 7 8.5 12 11 20 11L24 8V46L18 38 12.5 27 14 21Z" />
      <path d="M31 21C41 21 47 12 44 1 41 8.5 36 11 28 11L24 8V46L30 38 35.5 27 34 21Z" opacity="0.62" />
      <path className="bc-objective__eyes" d="M15.5 24 22 28 21 32 16.5 29.5ZM32.5 24 26 28 27 32 31.5 29.5Z" />
      <path className="bc-objective__cut" d="M24 12 27 16.5 24 21 21 16.5ZM20.5 37 24 35 27.5 37" />
    </>
  ),
}

/** Always shown beside the name of the objective, so assistive technology skips it. */
export function ObjectiveGlyph({ objective }: { objective: Objective }) {
  return (
    <svg className="bc-objective__glyph" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
      {glyphs[objective]}
    </svg>
  )
}
