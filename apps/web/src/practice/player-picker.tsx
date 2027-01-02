import { type PlayerOption, ROLES, type Role, type Slot } from "@moonrise/engine"
import { memo, useDeferredValue, useEffect, useMemo, useState } from "react"
import { practice } from "../copy/id/practice.ts"
import { ui } from "../copy/id/ui.ts"
import { PlayerRow } from "../ui/player-row.tsx"
import { Results, SearchField, SeasonField, SelectField } from "./picker-shell.tsx"
import { availability, type PlayerCard, type Pool, presetRole, searchPlayers } from "./pool.ts"

/** More rows than a phone shows at once. */
const FIRST_ROWS = 16

/** The first screen of a new list at once and the rest a frame later: drawing every row in one go is too slow. */
function useGradual<Item>(list: readonly Item[]): readonly Item[] {
  const [drawn, setDrawn] = useState(list)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setDrawn(list))
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [list])
  return drawn === list ? list : list.slice(0, FIRST_ROWS)
}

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
  const drawn = useGradual(found)
  const shown = useMemo(() => new Set(drawn.map(({ player }) => player.id)), [drawn])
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
        <SelectField
          label={practice.picker.role}
          value={role ?? ""}
          onChange={(event) => setRole(ROLES.find((id) => id === event.target.value) ?? null)}
        >
          <option value="">{practice.picker.allRoles}</option>
          {ROLES.map((id) => (
            <option key={id} value={id}>
              {ui.slotName[id]}
            </option>
          ))}
        </SelectField>
      </search>
      <Results
        count={practice.picker.players(found.length, role)}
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
      team={team.short}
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
