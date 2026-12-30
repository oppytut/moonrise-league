import { type Highlight, highlights, type SeriesResult } from "@moonrise/engine"
import { type RefObject, useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import { mySide } from "./model.ts"
import { type Cursor, DWELL_MS, finished, nextStep, openSeries } from "./progress.ts"
import { advance, buildTimeline, frameAt } from "./timeline.ts"

// A stall or a background tab must not fast-forward the match.
const LONGEST_FRAME_MS = 100

export interface PlaybackOptions {
  readonly stage: readonly SeriesResult[]
  readonly seed: string
  readonly speed: 1 | 2 | 4
  readonly highlightsOnly: boolean
  readonly reducedMotion: boolean
  readonly onMoment: (moment: Highlight) => void
}

export interface MapNodes {
  /** The ten markers in the order of `Frame.markers`. */
  readonly markers: RefObject<(HTMLElement | null)[]>
  readonly clock: RefObject<HTMLElement | null>
}

interface Head {
  cursor: Cursor | null
  key: string
  second: number
  dwell: number
  events: number
}

const gameKey = ({ series, game }: Cursor) => `${series}.${game}`

export function usePlayback({ stage, seed, speed, highlightsOnly, reducedMotion, onMoment }: PlaybackOptions) {
  const [cursor, setCursor] = useState(() => openSeries(stage, 0, highlightsOnly))
  const [playing, setPlaying] = useState(true)
  const [shown, setShown] = useState({ key: "", events: 0 })
  const series = stage[cursor.series]
  const game = series?.games[cursor.game]
  if (!series || !game) throw new RangeError(`no game at ${gameKey(cursor)}`)

  const timeline = useMemo(() => buildTimeline(game, { seed, seriesId: series.id }), [game, seed, series.id])
  const moments = useMemo(() => highlights(game.events), [game])
  const markers = useRef<(HTMLElement | null)[]>([])
  const clock = useRef<HTMLElement | null>(null)
  const painted = useRef<readonly unknown[]>([])
  const head = useRef<Head>({ cursor: null, key: "", second: 0, dwell: 0, events: 0 })

  const paint = (second: number, events: number) => {
    const at = reducedMotion ? (game.events[events - 1]?.at ?? 0) : second
    // The nodes belong to the key: the map of a phone is mounted anew when its tab opens again.
    const key = [timeline, second, at, markers.current[0], clock.current]
    if (key.every((part, i) => part === painted.current[i])) return
    painted.current = key
    const frame = frameAt(timeline, second)
    const map = at === second ? frame : frameAt(timeline, at)
    const isMirrored = mySide(series) === 1
    map.markers.forEach(({ x, y, faded }, i) => {
      const node = markers.current[i]
      if (!node) return
      const [left, top] = isMirrored ? [y, x] : [x, y]
      node.style.transform = `translate3d(${left.toFixed(2)}cqw, ${top.toFixed(2)}cqh, 0)`
      node.toggleAttribute("data-faded", faded)
    })
    if (clock.current && clock.current.textContent !== frame.clock) clock.current.textContent = frame.clock
  }

  const tick = useEffectEvent((elapsedMs: number) => {
    const now = head.current
    if (now.cursor !== cursor) {
      if (now.key !== gameKey(cursor)) Object.assign(now, { key: gameKey(cursor), second: 0, events: 0 })
      Object.assign(now, { cursor, dwell: 0 })
    }
    const from = now.second
    const passed = playing ? elapsedMs : 0
    if (cursor.kind === "game") {
      now.second = advance(timeline, { from, elapsedMs: passed, speed })
      for (const moment of moments) if (moment.at > from && moment.at <= now.second) onMoment(moment)
    } else {
      now.second = timeline.seconds
      now.dwell += passed
    }
    while ((game.events[now.events]?.at ?? Number.POSITIVE_INFINITY) <= now.second) now.events++
    if (shown.key !== now.key || shown.events !== now.events) setShown({ key: now.key, events: now.events })
    paint(now.second, now.events)

    const isGameOver = cursor.kind === "game" && now.second >= timeline.seconds
    const isDwellOver = (cursor.kind === "card" || cursor.kind === "pause") && now.dwell >= DWELL_MS[cursor.kind]
    if (isGameOver || isDwellOver) setCursor(nextStep(stage, cursor, highlightsOnly))
  })

  useEffect(() => {
    let last: number | null = null
    const frame = (time: number) => {
      if (document.visibilityState === "hidden") last = null
      else {
        tick(last === null ? 0 : Math.min(time - last, LONGEST_FRAME_MS))
        last = time
      }
      id = requestAnimationFrame(frame)
    }
    let id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [])

  const unpainted = cursor.kind === "game" ? 0 : game.events.length
  return {
    cursor,
    series,
    game,
    events: shown.key === gameKey(cursor) ? shown.events : unpainted,
    playing,
    togglePlaying: () => setPlaying((value) => !value),
    skip: () => setCursor(finished(stage)),
    advanceStep: () => setCursor(nextStep(stage, cursor, highlightsOnly)),
    nodes: { markers, clock } satisfies MapNodes,
  }
}
