import { ChevronDown, Search } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { practice } from "../copy/id/practice.ts"
import { Button } from "../ui/button.tsx"
import type { Pool } from "./pool.ts"

export interface SearchFieldProps {
  value: string
  onChange: (value: string) => void
}

/** Typing starts at once with a keyboard; on touch screens the keyboard would cover the list, so it waits. */
const focusOnOpen = (input: HTMLInputElement | null) => {
  if (input && matchMedia("(pointer: fine)").matches) input.setAttribute("autofocus", "")
}

export function SearchField({ value, onChange }: SearchFieldProps) {
  return (
    <label className="picker__field picker__search">
      <span className="visually-hidden">{practice.picker.search}</span>
      <span className="picker__input">
        <Search aria-hidden size={18} />
        <input
          ref={focusOnOpen}
          type="search"
          value={value}
          placeholder={practice.picker.searchPlaceholder}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
    </label>
  )
}

export interface SelectFieldProps extends ComponentProps<"select"> {
  label: string
  /** Art of the chosen option, drawn inside the field. */
  art?: ReactNode | undefined
}

export function SelectField({ label, art, ...rest }: SelectFieldProps) {
  return (
    <label className="picker__field">
      <span>{label}</span>
      <span className="picker__select" data-art={art !== undefined || undefined}>
        {art}
        <select {...rest} />
        <ChevronDown aria-hidden size={18} />
      </span>
    </label>
  )
}

export interface SeasonFieldProps {
  seasons: Pool["seasons"]
  value: string | null
  onChange: (seasonId: string | null) => void
}

export function SeasonField({ seasons, value, onChange }: SeasonFieldProps) {
  return (
    <SelectField
      label={practice.picker.season}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">{practice.picker.allSeasons}</option>
      {seasons.map((season) => (
        <option key={season.id} value={season.id}>
          {season.name}
        </option>
      ))}
    </SelectField>
  )
}

export interface ResultsProps {
  count: string
  empty: boolean
  widen: string
  onReset: () => void
  children: ReactNode
}

export function Results({ count, empty, widen, onReset, children }: ResultsProps) {
  return (
    <>
      <p className="picker__count" role="status">
        {empty ? practice.picker.empty : count}
      </p>
      {empty && (
        <div className="picker__empty">
          <p>{widen}</p>
          <Button onClick={onReset}>{practice.picker.reset}</Button>
        </div>
      )}
      <ul className="picker__list" hidden={empty}>
        {children}
      </ul>
    </>
  )
}
