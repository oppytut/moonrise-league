import { PLAYOFF_TEAMS } from "@moonrise/engine"
import { type CSSProperties, type ReactNode, useId } from "react"
import type { Verdict } from "../result/verdict.ts"
import "./verdict-badge.css"

interface BadgeProps {
  size?: number | undefined
  /** Give it only where no text beside the badge says the same. */
  label?: string | undefined
  className?: string | undefined
}

export interface VerdictBadgeProps extends BadgeProps {
  verdict: Verdict
}

export type MvpBadgeProps = BadgeProps

export interface RankBadgeProps extends BadgeProps {
  rank: number
  /** How many teams were ranked; written under the rank when the badge is large enough. */
  of?: number | undefined
}

type Metal = "gold" | "silver" | "bronze" | "steel"
type Art = (metal: string) => ReactNode

const CUP =
  "M19 14H45V17H53V21C53 28 48.5 32.4 42.4 33 40.6 36 38 38 35 38.9V44H40L42 49H22L24 44H29V38.9C26 38 23.4 36 21.6 33 15.5 32.4 11 28 11 21V17H19ZM15 21C15 25 16.8 27.6 19.8 28.6 19.2 26.4 19 24 19 21ZM49 21H45C45 24 44.8 26.4 44.2 28.6 47.2 27.6 49 25 49 21Z"
const CUP_SHADE = "M32 14H45V21C45 31 40 37.5 35 38.9V44H40L42 49H32Z"
const STAR = "M32 0 34.6 7 42 7.3 36.2 11.9 38.2 19 32 14.9 25.8 19 27.8 11.9 22 7.3 29.4 7Z"
const SHIELD = "M32 2 58 9V32C58 46 47 56.5 32 62 17 56.5 6 46 6 32V9Z"
const SHIELD_FIELD = "M32 6.7 53.5 12.5V32C53.5 43.3 45 52 32 57.2 19 52 10.5 43.3 10.5 32V12.5Z"
const HEXAGON = "M32 2 58 17V47L32 62 6 47V17Z"
const HEXAGON_FIELD = "M32 7.2 53.5 19.6V44.4L32 56.8 10.5 44.4V19.6Z"
const LEAF = "M26 60.5C28.5 55.8 33.6 54 39 55.4 36.6 60.2 31.6 62.2 26 60.5Z"
const LEAVES = [24, 46, 68, 90, 112, 134]

function Laurel({ metal }: { metal: string }) {
  const branch = LEAVES.map((turn) => <path key={turn} d={LEAF} fill={metal} transform={`rotate(${-turn} 32 32)`} />)
  return (
    <>
      <g>{branch}</g>
      <g transform="matrix(-1 0 0 1 64 0)">{branch}</g>
    </>
  )
}

/** One small moon for every step around the large one, with a spike at each quarter. */
function Orbit({ metal }: { metal: string }) {
  return Array.from({ length: 16 }, (_, step) => step * 22.5).map((turn) => (
    <path
      key={turn}
      d={turn % 90 === 0 ? "M32 0 34.8 8.5H29.2Z" : "M32 2.4A2.7 2.7 0 1 1 32 7.8 2.7 2.7 0 0 1 32 2.4Z"}
      fill={metal}
      transform={`rotate(${turn} 32 32)`}
    />
  ))
}

const verdicts: Readonly<Record<Verdict, { metal: Metal; art: Art }>> = {
  perfect: {
    metal: "gold",
    art: (metal) => (
      <>
        <Orbit metal={metal} />
        <circle className="badge__field" cx="32" cy="32" r="22.5" />
        <circle cx="32" cy="32" r="19.5" fill={metal} />
        <path className="badge__shade" d="M44.5 17A19.5 19.5 0 1 1 17 44.5 22.5 22.5 0 0 0 44.5 17Z" />
        <path
          className="badge__shade"
          d="M24 18.5A3.2 3.2 0 1 1 24 24.9 3.2 3.2 0 0 1 24 18.5ZM20 30A2 2 0 1 1 20 34 2 2 0 0 1 20 30ZM33 42A2.6 2.6 0 1 1 33 47.2 2.6 2.6 0 0 1 33 42Z"
        />
        <path className="badge__light" d="M34 20.5 36.9 28.6 45 31.5 36.9 34.4 34 42.5 31.1 34.4 23 31.5 31.1 28.6Z" />
      </>
    ),
  },
  double: {
    metal: "gold",
    art: (metal) => (
      <>
        <Laurel metal={metal} />
        <g transform="translate(4.6 15.5) scale(.56)">
          <path d={CUP} fill={metal} />
          <path className="badge__shade" d={CUP_SHADE} />
        </g>
        <g transform="translate(23.6 15.5) scale(.56)">
          <path className="badge__gap" d={CUP} />
          <path d={CUP} fill={metal} />
          <path className="badge__shade" d={CUP_SHADE} />
        </g>
        <path d={STAR} fill={metal} transform="translate(8.6 2.5) scale(.73)" />
      </>
    ),
  },
  eventChampion: {
    metal: "gold",
    art: (metal) => (
      <>
        <path d={HEXAGON} fill={metal} />
        <path className="badge__field" d={HEXAGON_FIELD} />
        <path
          className="badge__line"
          d="M32 15A17 17 0 1 1 32 49 17 17 0 0 1 32 15ZM15 32H49M32 15C22 24 22 40 32 49M32 15C42 24 42 40 32 49"
        />
        <path className="badge__raised" d={STAR} fill={metal} transform="translate(-3.2 20.2) scale(1.1)" />
      </>
    ),
  },
  champion: {
    metal: "gold",
    art: (metal) => (
      <>
        <Laurel metal={metal} />
        <g transform="translate(6.1 6.5) scale(.81)">
          <path d={CUP} fill={metal} />
          <path className="badge__shade" d={CUP_SHADE} />
          <path className="badge__mark" d="M34.5 17.5A8 8 0 1 0 39.5 28.5 6.8 6.8 0 1 1 34.5 17.5Z" />
        </g>
      </>
    ),
  },
  finalist: {
    metal: "silver",
    art: (metal) => (
      <>
        <path className="badge__ribbon" d="M14 0H27L36 22H23Z" />
        <path className="badge__ribbon badge__ribbon--near" d="M50 0H37L28 22H41Z" />
        <circle cx="32" cy="40" r="23" fill={metal} />
        <circle className="badge__field" cx="32" cy="40" r="18.5" />
        <path d="M36 25.5A15 15 0 1 0 45.6 46 12.6 12.6 0 1 1 36 25.5Z" fill={metal} />
        <path className="badge__light" d="M40.5 29 42.3 34.2 47.5 36 42.3 37.8 40.5 43 38.7 37.8 33.5 36 38.7 34.2Z" />
      </>
    ),
  },
  playoffs: {
    metal: "bronze",
    art: (metal) => (
      <>
        <path d={SHIELD} fill={metal} />
        <path className="badge__field" d={SHIELD_FIELD} />
        <path d="M32 14 47 27V35L32 22 17 35V27ZM32 29 47 42V50L32 37 17 50V42Z" fill={metal} />
      </>
    ),
  },
  missed: {
    metal: "steel",
    art: (metal) => (
      <>
        <path d={HEXAGON} fill={metal} />
        <path className="badge__field" d={HEXAGON_FIELD} />
        <path d="M18 36A14 14 0 0 1 46 36Z" fill={metal} />
        <path className="badge__line" d="M12.5 40H51.5M18 45H46M25 50H39" />
      </>
    ),
  },
  winless: {
    metal: "steel",
    art: (metal) => (
      <>
        <circle cx="32" cy="32" r="29" fill={metal} />
        <circle className="badge__field" cx="32" cy="32" r="25" />
        <path d="M44 14A21.6 21.6 0 1 1 14 44 24.5 24.5 0 0 0 44 14Z" fill={metal} opacity="0.55" />
        <path className="badge__gap" d="M36 0 28 17 37 27 26 39 33 48 27 64" />
      </>
    ),
  },
}

interface FrameProps extends BadgeProps {
  name: string
  metal: Metal
  art: Art
  children?: ReactNode
}

function Frame({ name, metal, art, size = 64, label, className, children }: FrameProps) {
  const id = useId()
  const style: CSSProperties & Record<`--${string}`, string> = { "--badge-size": `${size}px` }
  return (
    <span
      className={className ? `badge ${className}` : "badge"}
      data-badge={name}
      data-metal={metal}
      style={style}
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="44" y2="64">
          <stop className="badge__stop-light" offset="0" />
          <stop className="badge__stop" offset="0.42" />
          <stop className="badge__stop-deep" offset="1" />
        </linearGradient>
        {art(`url(#${id})`)}
      </svg>
      {children}
    </span>
  )
}

export function VerdictBadge({ verdict, ...rest }: VerdictBadgeProps) {
  return <Frame {...rest} {...verdicts[verdict]} name={verdict} />
}

const mvp: Art = (metal) => (
  <>
    <path
      d="M32 17.5 38.2 32.9 54.8 34.1 42.1 44.8 46.1 60.9 32 52.1 17.9 60.9 21.9 44.8 9.2 34.1 25.8 32.9Z"
      fill={metal}
    />
    <path
      className="badge__shade"
      d="M32 17.5 38.2 32.9 32 41.5ZM54.8 34.1 42.1 44.8 32 41.5ZM46.1 60.9 32 52.1V41.5ZM17.9 60.9 21.9 44.8 32 41.5ZM9.2 34.1 25.8 32.9 32 41.5Z"
    />
    <path d="M12.5 3.5 22.5 9 32 0 41.5 9 51.5 3.5 47 20.5 32 13.5 17 20.5Z" fill={metal} />
    <path className="badge__mark" d="M16.1 17 32 9.6 47.9 17 47 20.5 32 13.5 17 20.5Z" />
  </>
)

export function MvpBadge({ size = 28, ...rest }: MvpBadgeProps) {
  return <Frame {...rest} size={size} name="mvp" metal="gold" art={mvp} />
}

const PODIUM: readonly Metal[] = ["gold", "silver", "bronze"]
const ROOM_FOR_TOTAL = 40

const podium: Art = (metal) => (
  <>
    <path
      d="M32 0 39.7 7.4 50.2 6 52 16.4 61.4 21.3 56.8 30.9 61.4 42.7 52 47.6 50.2 58 39.7 56.6 32 64 24.3 56.6 13.8 58 12 47.6 2.6 42.7 7.2 30.9 2.6 21.3 12 16.4 13.8 6 24.3 7.4Z"
      fill={metal}
    />
    <circle className="badge__groove" cx="32" cy="32" r="21.5" />
  </>
)

const playoff: Art = (metal) => (
  <>
    <path d={SHIELD} fill={metal} />
    <path className="badge__field" d={SHIELD_FIELD} />
  </>
)

const plain: Art = () => <path className="badge__plain" d="M19 5H45L59 19V45L45 59H19L5 45V19Z" />

function rankArt(rank: number): { name: string; metal: Metal; art: Art } {
  const metal = PODIUM[rank - 1]
  if (metal) return { name: "podium", metal, art: podium }
  if (rank <= PLAYOFF_TEAMS) return { name: "playoff", metal: "steel", art: playoff }
  return { name: "rank", metal: "steel", art: plain }
}

export function RankBadge({ rank, of, size = 28, ...rest }: RankBadgeProps) {
  const total = of !== undefined && size >= ROOM_FOR_TOTAL ? `/${of}` : undefined
  return (
    <Frame {...rest} {...rankArt(rank)} size={size}>
      <span className="badge__rank" data-rank={rank} data-total={total} />
    </Frame>
  )
}
