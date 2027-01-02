import { type Catalog, findPlayer, findTeam, type PlayerOption } from "@moonrise/engine"
import { draft } from "../copy/id/draft.ts"
import { ui } from "../copy/id/ui.ts"
import { PlayerRow } from "../ui/player-row.tsx"
import { TeamCrest } from "../ui/team-crest.tsx"
import { sortOptions } from "./model.ts"
import { seasonNumber } from "./team.ts"

export interface TeamListProps {
  readonly catalog: Catalog
  readonly teamId: string
  readonly options: readonly PlayerOption[]
  readonly onPick: (option: PlayerOption) => void
}

export function TeamList({ catalog, teamId, options, onPick }: TeamListProps) {
  const team = findTeam(catalog, teamId)
  const sorted = sortOptions(options, (playerId) => findPlayer(catalog, playerId).role)

  return (
    <div className="panel team-list">
      <div className="panel__head">
        <TeamCrest short={team.short} tone="opponent" size={36} />
        <div className="panel__title">
          <h2 tabIndex={-1} data-focus>
            {team.name}
          </h2>
          <p>
            {draft.season(seasonNumber(catalog, team.seasonId))} · {draft.pick.instruction}
          </p>
        </div>
      </div>
      <ul className="draft__list">
        {sorted.map((option) => {
          const player = findPlayer(catalog, option.playerId)
          const otherRoles = player.alt.map((role) => ui.slotShort[role]).join(", ")
          return (
            <li key={option.playerId}>
              <PlayerRow
                roleId={player.role}
                name={player.name}
                meta={otherRoles ? draft.pick.also(otherRoles) : undefined}
                rating={option.rating}
                strength={option.label}
                price={option.price}
                disabledReason={blockedReason(option)}
                onPick={() => onPick(option)}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function blockedReason({ blocked }: PlayerOption): string | undefined {
  switch (blocked) {
    case "person":
      return draft.pick.person
    case "budget":
      return draft.pick.budget
    case null:
      return undefined
  }
}
