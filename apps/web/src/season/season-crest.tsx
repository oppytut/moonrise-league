import { ME } from "@moonrise/engine"
import { type BroadcastNames, teamName } from "../broadcast/model.ts"
import { TeamCrest } from "../ui/team-crest.tsx"

export interface SeasonCrestProps {
  readonly teamId: string
  readonly names: BroadcastNames
  readonly size?: number | undefined
}

export function SeasonCrest({ teamId, names, size }: SeasonCrestProps) {
  return <TeamCrest short={teamName(names, teamId).short} tone={teamId === ME ? "you" : "opponent"} size={size} />
}
