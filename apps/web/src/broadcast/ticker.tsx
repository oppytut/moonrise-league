import type { Highlight } from "@moonrise/engine"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"

const ANNOUNCE_GAP_MS = 3000
const BANNER_MS = 1200

/** Speaks the newest line at most once per 3 seconds; older lines in between are dropped. */
function Announcer({ line }: { line: string }) {
  const [spoken, setSpoken] = useState("")
  const spokenAt = useRef(Number.NEGATIVE_INFINITY)
  // The gap counts from when the line reached the page, which on a slow device is later than the timer.
  useLayoutEffect(() => {
    if (spoken) spokenAt.current = performance.now()
  }, [spoken])
  useEffect(() => {
    const wait = spokenAt.current + ANNOUNCE_GAP_MS - performance.now()
    const timer = setTimeout(
      () => {
        spokenAt.current = performance.now()
        setSpoken(line)
      },
      Math.max(0, wait),
    )
    return () => clearTimeout(timer)
  }, [line])
  return (
    <p className="visually-hidden" aria-live="polite" data-testid="announcer">
      {spoken}
    </p>
  )
}

export function Ticker({ line, isMine }: { line: string; isMine: boolean | null }) {
  return (
    <section className="bc-ticker" aria-label={copy.ticker} data-mine={isMine ?? undefined}>
      <span className="bc-shape" aria-hidden="true" />
      <p data-testid="ticker">{line}</p>
      <Announcer line={line} />
    </section>
  )
}

export interface BannerItem {
  readonly moment: Highlight
  readonly player: string
  readonly isMine: boolean
}

export function Banner({ item, onDone }: { item: BannerItem; onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const timer = setTimeout(() => done.current(), BANNER_MS)
    return () => clearTimeout(timer)
  }, [])
  return (
    <p className="bc-banner" data-mine={item.isMine} data-testid="banner">
      <strong>{copy.multi[item.moment.count]}</strong>
      <span>{item.player}</span>
    </p>
  )
}
