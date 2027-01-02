import { ROLES } from "@moonrise/engine"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { RoleGlyph } from "../ui/role-glyph.tsx"
import { terrain } from "./map-terrain.ts"
import type { Side } from "./model.ts"
import { MAP, type Point } from "./timeline.ts"
import type { MapNodes } from "./use-playback.ts"

const SLOTS = ([0, 1] as const).flatMap((side) => ROLES.map((role) => ({ side, role })))

const RAMPARTS =
  "M-8-17.2A19 19 0 0 1-1.5-18.9M7.1-17.6A19 19 0 0 1 10.3-15.9M15.9-10.3A19 19 0 0 1 17.6-7.1M18.9 1.5A19 19 0 0 1 17.2 8"
const MARIA =
  "M-3.6-2.3a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0M1 .9a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M-2.4 2.7a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0"
const SHELL =
  "M-3.1.9C-3.1-1.5-1.6-2.7 0-2.7S3.1-1.5 3.1.9ZM3.5.9C3.5-.5 5.1-.7 5.1.3 5.1.8 4.6.9 3.5.9ZM-2.4 1.5H-1V2.1H-2.4ZM1 1.5H2.4V2.1H1Z"
const HORNS =
  "M-2-.6C-4-.9-4.4-2.3-4-3.7-3.3-2.5-2.5-2.2-1.5-2.1L0-2.7 1.5-2.1C2.5-2.2 3.3-2.5 4-3.7 4.4-2.3 4-.9 2-.6L1.3 1.4 0 2.2-1.3 1.4Z"

function Pit({ center }: { center: Point }) {
  return (
    <g transform={`translate(${center.x} ${center.y})`}>
      <circle className="bc-map__pit-shade" cy="1" r="9" />
      <circle className="bc-map__pit" r="8.4" />
      <circle className="bc-map__pit-stones" r="8.8" />
      <circle className="bc-map__pit-rim" r="7.3" />
    </g>
  )
}

function PitName({ center, name, glyph }: { center: Point; name: string; glyph: string }) {
  return (
    <g transform={`translate(${center.x} ${center.y})`}>
      <path className="bc-map__glyph" d={glyph} transform="translate(0 -2.2)" />
      <text className="bc-map__label" y="2.9">
        {name}
      </text>
    </g>
  )
}

/** The platform of the bottom left base; the other base is the same one turned around. */
function Platform() {
  return (
    <>
      <circle className="bc-map__glow" r="34" />
      <circle className="bc-map__yard-shade" r="20" />
      <circle className="bc-map__yard" r="19" />
      <circle className="bc-map__yard-ring" r="13.4" />
      <path className="bc-map__rampart-shade" d={RAMPARTS} />
      <path className="bc-map__rampart" d={RAMPARTS} />
      <path className="bc-map__rampart-light" d={RAMPARTS} />
      <circle className="bc-map__glow" r="15" />
      <circle className="bc-map__dais" r="7.6" />
    </>
  )
}

export function MatchMap({ mine, nodes }: { mine: Side; nodes: MapNodes }) {
  const [home, away] = MAP.bases
  return (
    <div className="bc-map" role="img" aria-label={`${copy.map}. ${copy.mapShapes}`} data-testid="map">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id="bc-map-edge">
            <rect width="100" height="100" rx="7" />
          </clipPath>
          <radialGradient id="bc-map-vignette" r="0.72">
            <stop className="bc-map__clear" offset="0.6" />
            <stop className="bc-map__dark" offset="1" />
          </radialGradient>
          <radialGradient id="bc-map-glow-mine">
            <stop className="bc-map__glow-core" data-mine="true" offset="0.5" />
            <stop className="bc-map__glow-edge" data-mine="true" offset="1" />
          </radialGradient>
          <radialGradient id="bc-map-glow-theirs">
            <stop className="bc-map__glow-core" data-mine="false" offset="0.5" />
            <stop className="bc-map__glow-edge" data-mine="false" offset="1" />
          </radialGradient>
        </defs>
        <g clipPath="url(#bc-map-edge)">
          <rect className="bc-map__ground" width="100" height="100" />
          <path className="bc-map__meadow" d={terrain.meadows} />
          <path className="bc-map__trail" d={terrain.trails} />
          <path className="bc-map__bank" d={terrain.river} />
          <path className="bc-map__water" d={terrain.river} />
          <path className="bc-map__lane-edge" d={terrain.lanes} />
          <path className="bc-map__lane" d={terrain.lanes} />
          <path className="bc-map__lane-light" d={terrain.lanes} />
          <path className="bc-map__track" d={terrain.lanes} />
          <path className="bc-map__ford" d={terrain.river} />
          <path className="bc-map__deep" d={terrain.river} />
          <path className="bc-map__wave" d={terrain.waves} />
          <Pit center={MAP.turtle} />
          <Pit center={MAP.lord} />
          <path className="bc-map__camp" d={terrain.camps} />
          <path className="bc-map__camp-fire" d={terrain.campFires} />
          <path className="bc-map__bush" d={terrain.bushes} />
          <path className="bc-map__shade" d={terrain.walls} transform="translate(0.9 1.8)" />
          <path className="bc-map__wall-side" d={terrain.walls} transform="translate(0 1)" />
          <path className="bc-map__wall" d={terrain.walls} />
          <path className="bc-map__shade" d={terrain.trees} transform="translate(0.7 1)" />
          <path className="bc-map__tree" d={terrain.trees} />
          <path className="bc-map__tree-top" d={terrain.treeTops} />
          <path className="bc-map__tree-light" d={terrain.treeLights} />
          <rect className="bc-map__vignette" width="100" height="100" />
          <g className="bc-map__base" data-mine="true" transform={`translate(${home.x} ${home.y})`}>
            <Platform />
            <circle className="bc-map__moon" r="5.4" />
            <path className="bc-map__mare" d={MARIA} />
          </g>
          <g className="bc-map__base" data-mine="false" transform={`translate(${away.x} ${away.y})`}>
            <g transform="scale(-1)">
              <Platform />
            </g>
            <path className="bc-map__moon" d="M1.2-5.2a5.4 5.4 0 1 0 4.1 8.6A6.2 6.2 0 0 1 1.2-5.2Z" />
          </g>
          <path className="bc-map__shade" d={terrain.towerBases} />
          <path className="bc-map__tower" data-mine="true" d={terrain.towers[0]} />
          <path className="bc-map__tower" data-mine="false" d={terrain.towers[1]} />
        </g>
        <rect className="bc-map__frame" x="0.9" y="0.9" width="98.2" height="98.2" rx="6.1" />
        <rect className="bc-map__frame-light" x="1.9" y="1.9" width="96.2" height="96.2" rx="5.2" />
        <PitName center={MAP.turtle} name={copy.turtle} glyph={SHELL} />
        <PitName center={MAP.lord} name={copy.lord} glyph={HORNS} />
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
