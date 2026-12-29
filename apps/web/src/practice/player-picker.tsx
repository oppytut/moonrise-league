import { type PlayerOption, ROLES, type Role, type Slot } from "@moonrise/engine"
import { memo, useDeferredValue, useMemo, useState } from "react"
import { practice } from "../copy/id/practice.ts"
import { ui } from "../copy/id/ui.ts"
import { PlayerRow } from "../ui/player-row.tsx"
import { Results, SearchField, SeasonField } from "./picker-shell.tsx"
import { availability, type PlayerCard, type Pool, presetRole, searchPlayers } from "./pool.ts"

export interface PlayerPickerProps {
  slot: Slot
  pool: Pool
  options: ReadonlyMap<string, PlayerOption>
  selectedId: string | null
  onPick: (playerId: string) => void
}

export function PlayerPicker({ slot, pool, options, selectedId, onPick }: PlayerPickerProps) {
  const [query, setQuery] = useState("")
  const [seasonId, setSeasonId] = useState<string | null>(null)
  const [role, setRole] = useState<Role | null>(presetRole(slot))
  // Typing stays responsive on slow phones: the list follows one render behind the field.
  const deferredQuery = useDeferredValue(query)
  const found = useMemo(
    () => searchPlayers(pool.players, { query: deferredQuery, seasonId, role }),
    [pool, deferredQuery, seasonId, role],
  )
  const shown = useMemo(() => new Set(found.map(({ player }) => player.id)), [found])
  const reset = () => {
    setQuery("")
    setSeasonId(null)
    setRole(null)
  }

  return (
    <div className="picker">
      <search className="picker__filters">
        <SearchField value={query} onChange={setQuery} />
        <SeasonField seasons={pool.seasons} value={seasonId} onChange={setSeasonId} />
        <label className="picker__field">
          <span>{practice.picker.role}</span>
          <select
            value={role ?? ""}
            onChange={(event) => setRole(ROLES.find((id) => id === event.target.value) ?? null)}
          >
            <option value="">{practice.picker.allRoles}</option>
            {ROLES.map((id) => (
              <option key={id} value={id}>
                {ui.slotName[id]}
              </option>
            ))}
          </select>
        </label>
      </search>
      <Results
        count={practice.picker.players(found.length)}
        empty={found.length === 0}
        widen={practice.picker.widenPlayers}
        onReset={reset}
      >
        {/* Rows are hidden, not removed: rebuilding the whole league on each keystroke is too slow. */}
        {pool.players.map((card) => (
          <li key={card.player.id} hidden={!shown.has(card.player.id)}>
            <Option
              slot={slot}
              card={card}
              option={options.get(card.player.id)}
              selected={card.player.id === selectedId}
              onPick={onPick}
            />
          </li>
        ))}
      </Results>
    </div>
  )
}

interface OptionProps {
  slot: Slot
  card: PlayerCard
  option: PlayerOption | undefined
  selected: boolean
  onPick: (playerId: string) => void
}

/** Memoised apart from its list item, so showing and hiding rows never renders their content again. */
const Option = memo(function Option({ slot, card, option, selected, onPick }: OptionProps) {
  const { player, team, seasonName } = card
  const origin = `${team.name} \u00b7 ${seasonName}`
  const fit = availability(option, slot)
  const reason = fit.free
    ? undefined
    : `${fit.takenBy ? practice.picker.takenBy(fit.takenBy) : practice.picker.unavailable}\n${origin}`
  return (
    <PlayerRow
      roleId={player.role}
      name={player.name}
      meta={origin}
      rating={option?.rating ?? null}
      strength={option?.label}
      price={option?.price}
      penalty={fit.free ? fit.penalty : undefined}
      selected={selected}
      disabledReason={reason}
      onPick={() => onPick(player.id)}
    />
  )
})
