import { useEffect, useId, useState } from "react"
import { TeamCrest } from "../ui/team-crest.tsx"
import { LAND_HOLD_MS, SPIN_DELAYS_MS } from "./spin.ts"
import "./wheel.css"

export interface WheelResult {
  readonly code: string
  readonly name: string
}

export interface MoonOrbitProps {
  readonly lit?: number | undefined
  readonly landed?: WheelResult | undefined
  // A new key restarts the CSS sweep, which makes the moon wax and wane once per step.
  readonly sweep?: { readonly key: number; readonly ms: number } | undefined
}

const ORBIT = [
  [100, 12],
  [144, 23.8],
  [176.2, 56],
  [188, 100],
  [176.2, 144],
  [144, 176.2],
  [100, 188],
  [56, 176.2],
  [23.8, 144],
  [12, 100],
  [23.8, 56],
  [56, 23.8],
] as const

export function MoonOrbit({ lit, landed, sweep }: MoonOrbitProps) {
  const clip = useId()
  return (
    <svg className="orbit" viewBox="0 0 200 200" aria-hidden="true" data-landed={landed ? true : undefined}>
      <defs>
        <clipPath id={clip}>
          <circle cx="100" cy="100" r="64" />
        </clipPath>
      </defs>
      {ORBIT.map(([x, y], index) => (
        <circle
          key={`${x} ${y}`}
          className="orbit__dot"
          data-lit={lit === undefined ? undefined : trail(lit, index)}
          cx={x}
          cy={y}
          r="5"
        />
      ))}
      <circle className="orbit__moon" cx="100" cy="100" r="64" />
      <g clipPath={`url(#${clip})`}>
        {sweep ? (
          <circle
            key={sweep.key}
            className="orbit__sweep"
            style={{ animationDuration: `${sweep.ms}ms` }}
            cx="100"
            cy="100"
            r="64"
          />
        ) : (
          !landed && <path className="orbit__crescent" d="M100 36a64 64 0 0 1 0 128 46 64 0 0 0 0-128z" />
        )}
      </g>
      {landed && (
        <>
          <circle className="orbit__full" cx="100" cy="100" r="64" />
          <circle className="orbit__pulse" cx="100" cy="100" r="64" />
          <text className="orbit__code" x="100" y="100">
            {landed.code}
          </text>
        </>
      )}
    </svg>
  )
}

function trail(lit: number, index: number): "head" | "tail" | undefined {
  if (index === lit % ORBIT.length) return "head"
  return index === (lit + ORBIT.length - 1) % ORBIT.length ? "tail" : undefined
}

export interface WheelProps {
  readonly codes: readonly string[]
  readonly result: WheelResult
  readonly spinningLabel: string
  readonly onDone: () => void
}

// The result is already decided by the engine; mounting the wheel only reveals it.
export function Wheel({ codes, result, spinningLabel, onDone }: WheelProps) {
  const [step, setStep] = useState(0)
  const delay = SPIN_DELAYS_MS[step]
  const landed = delay === undefined

  // Keyed on the step, not the delay: two equal delays in a row must still start a new timer.
  useEffect(() => {
    const next = step < SPIN_DELAYS_MS.length ? () => setStep(step + 1) : onDone
    const timer = setTimeout(next, SPIN_DELAYS_MS[step] ?? LAND_HOLD_MS)
    return () => clearTimeout(timer)
  }, [step, onDone])

  return (
    // The keyboard stops the wheel with the button in the action bar; this is the larger target for a thumb.
    <button type="button" className="wheel" tabIndex={-1} aria-hidden="true" onClick={onDone}>
      <MoonOrbit
        lit={landed ? 0 : step}
        landed={landed ? result : undefined}
        sweep={landed ? undefined : { key: step, ms: delay }}
      />
      <span className="wheel__caption" data-landed={landed || undefined}>
        {landed ? (
          <>
            <TeamCrest short={result.code} tone="opponent" size={32} />
            {result.name}
          </>
        ) : (
          codes[step % codes.length]
        )}
      </span>
      <span className="wheel__hint">{landed ? "\u00a0" : spinningLabel}</span>
    </button>
  )
}
