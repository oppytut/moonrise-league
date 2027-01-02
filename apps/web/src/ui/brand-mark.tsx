import { useId } from "react"
import "./brand-mark.css"

export interface BrandMarkProps {
  /** Height in px; the crest is as wide as it is high. */
  size?: number | undefined
  /** Give it only where the name of the product is not already written beside the mark. */
  label?: string | undefined
  className?: string | undefined
}

/* public/icon.svg draws the same outlines; brand-mark.test.ts keeps the two alike. */
export const crest = {
  field: "M32 3 58 11V31C58 45 48.5 55.5 32 61 15.5 55.5 6 45 6 31V11Z",
  halo: "M31 13A18.5 18.5 0 1 1 31 50 18.5 18.5 0 0 1 31 13Z",
  moon: "M36 13.7A18.5 18.5 0 1 0 48 38.5 15.4 15.4 0 1 1 36 13.7Z",
  star: "M43.5 13.5 45.9 20.6 53 23 45.9 25.4 43.5 32.5 41.1 25.4 34 23 41.1 20.6Z",
  ridge: "M4 36 19 46.5 25.5 40.5 32 46.5 38.5 40.5 45 46.5 60 36V64H4Z",
  crestline:
    "M4 34 19 44.5 25.5 38.5 32 44.5 38.5 38.5 45 44.5 60 34V39L45 49.5 38.5 43.5 32 49.5 25.5 43.5 19 49.5 4 39Z",
  rim: "M32 1 60 9.5V31C60 46.5 49.5 57 32 63 14.5 57 4 46.5 4 31V9.5ZM32 6.4 9.1 13.3V31C9.1 43.3 17.3 52.2 32 57.6 46.7 52.2 54.9 43.3 54.9 31V13.3Z",
} as const

export function BrandMark({ size = 48, label, className }: BrandMarkProps) {
  const id = useId()
  const gold = `${id}gold`
  const night = `${id}night`
  const clip = `${id}clip`
  return (
    <svg
      className={className ? `brand-mark ${className}` : "brand-mark"}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="0.35" y2="1">
          <stop className="brand-mark__gold-light" offset="0" />
          <stop className="brand-mark__gold" offset="0.45" />
          <stop className="brand-mark__gold-deep" offset="1" />
        </linearGradient>
        <linearGradient id={night} x1="0" y1="0" x2="0" y2="1">
          <stop className="brand-mark__ink" offset="0" />
          <stop className="brand-mark__night" offset="1" />
        </linearGradient>
      </defs>
      <clipPath id={clip}>
        <path d={crest.field} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d={crest.field} fill={`url(#${night})`} />
        <path className="brand-mark__halo" d={crest.halo} />
        <path d={crest.moon} fill={`url(#${gold})`} />
        <path className="brand-mark__ridge" d={crest.ridge} />
        <path d={crest.crestline} fill={`url(#${gold})`} />
        <path className="brand-mark__star" d={crest.star} />
      </g>
      <path d={crest.rim} fill={`url(#${gold})`} fillRule="evenodd" />
    </svg>
  )
}
