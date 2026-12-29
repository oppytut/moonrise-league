import { ROLES } from "@moonrise/engine"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import type { Side } from "./model.ts"
import { MAP, type Point } from "./timeline.ts"
import type { MapNodes } from "./use-playback.ts"

const SLOTS = ([0, 1] as const).flatMap((side) => ROLES.map((role) => ({ side, role })))

const LANES = ["M8 92C0 22 22 0 92 8", "M8 92C78 100 100 78 92 8", "M8 92L92 8"]
const RIVER = "M15 15C27 17 22 32 34 35S43 52 52 51S62 67 67 63S77 80 85 85"
const CRATERS = [
  { x: 63, y: 24, r: 8 },
  { x: 66, y: 27, r: 2.5 },
  { x: 24, y: 70, r: 5.5 },
  { x: 82, y: 52, r: 3.5 },
  { x: 40, y: 14, r: 2.5 },
  { x: 50, y: 86, r: 2 },
]

function Objective({ center, name }: { center: Point; name: string }) {
  return (
    <g>
      <circle className="bc-map__pit" cx={center.x} cy={center.y} r="7.5" />
      <circle className="bc-map__pit-rim" cx={center.x} cy={center.y} r="5.5" />
      <text className="bc-map__label" x={center.x} y={center.y}>
        {name}
      </text>
    </g>
  )
}

export function MatchMap({ mine, nodes }: { mine: Side; nodes: MapNodes }) {
  const [home, away] = MAP.bases
  return (
    <div className="bc-map" role="img" aria-label={`${copy.map}. ${copy.mapShapes}`} data-testid="map">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect className="bc-map__ground" x="0.5" y="0.5" width="99" height="99" rx="9" />
        {CRATERS.map(({ x, y, r }) => (
          <circle key={`${x}-${y}`} className="bc-map__crater" cx={x} cy={y} r={r} />
        ))}
        <path className="bc-map__river" d={RIVER} />
        {LANES.map((lane) => (
          <path key={lane} className="bc-map__lane" d={lane} />
        ))}
        {LANES.map((lane) => (
          <path key={lane} className="bc-map__track" d={lane} />
        ))}
        <Objective center={MAP.turtle} name={copy.turtle} />
        <Objective center={MAP.lord} name={copy.lord} />
        <circle className="bc-map__home" cx={home.x} cy={home.y} r="7" />
        <circle className="bc-map__mare" cx={home.x - 2} cy={home.y - 2.5} r="2" />
        <circle className="bc-map__mare" cx={home.x + 2.6} cy={home.y + 1} r="1.4" />
        <circle className="bc-map__mare" cx={home.x - 1.5} cy={home.y + 3.2} r="1" />
        <circle className="bc-map__away" cx={away.x} cy={away.y} r="7" />
        <path
          className="bc-map__crescent"
          d={`M${away.x + 1} ${away.y - 4.5}a4.6 4.6 0 1 0 3.6 7.4A5.4 5.4 0 0 1 ${away.x + 1} ${away.y - 4.5}Z`}
        />
      </svg>
      {SLOTS.map(({ side, role }, i) => (
        <span
          key={`${side}-${role}`}
          className="bc-marker"
          data-mine={side === mine}
          data-role={role}
          ref={(node) => {
            nodes.markers.current[i] = node
          }}
        >
          <span className="bc-marker__face">
            <RoleGlyph roleId={role} />
          </span>
        </span>
      ))}
    </div>
  )
}
