import { ME } from "@moonrise/engine"
import { type BroadcastNames, teamName } from "../broadcast/model.ts"
import { TeamCrest } from "../ui/team-crest.tsx"
import { RankBadge } from "../ui/verdict-badge.tsx"

export interface SideCrestProps {
  readonly names: BroadcastNames
  readonly teamId: string
  readonly size?: number | undefined
}

/** The crest of any team of the season: gold for the own team, in the color of its club for every other. */
export function SideCrest({ names, teamId, size = 24 }: SideCrestProps) {
  return <TeamCrest short={teamName(names, teamId).short} tone={teamId === ME ? "you" : "opponent"} size={size} />
}

/** The badge draws the rank in CSS, so the number itself stays in the page for screen readers and for copying. */
export function RankMark({ rank }: { rank: number }) {
  return (
    <>
      <RankBadge rank={rank} size={26} />
      <span className="visually-hidden">{rank}</span>
    </>
  )
}
