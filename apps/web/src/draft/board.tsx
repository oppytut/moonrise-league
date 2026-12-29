import {
  type Action,
  type Catalog,
  findPlayer,
  findTeam,
  type Legal,
  ME,
  ovrParts,
  type PlayerOption,
  predictTable,
  type RunState,
  ratingsVisible,
  type Slot,
} from "@moonrise/engine"
import { useCallback, useEffect, useRef, useState } from "react"
import { useMedia } from "../broadcast/use-media.ts"
import { draft } from "../copy/id/draft.ts"
import { ActionBar } from "../ui/action-bar.tsx"
import { DraftActions, draftHint } from "./actions.tsx"
import { CoachPanel } from "./coach-panel.tsx"
import { DraftHeader } from "./header.tsx"
import { IdlePanel } from "./idle-panel.tsx"
import { LeagueRow } from "./league-row.tsx"
import { tapSlot } from "./model.ts"
import { ReadyPanel } from "./ready-panel.tsx"
import { type SlotChoice, SlotSheet } from "./slot-sheet.tsx"
import { flickerCodes } from "./spin.ts"
import { StoreNotices } from "./store-notices.tsx"
import { seasonNumber, starterIds } from "./team.ts"
import { TeamList } from "./team-list.tsx"
import { TeamStrip } from "./team-strip.tsx"
import { Wheel } from "./wheel.tsx"

export interface DraftBoardProps {
  readonly state: RunState
  readonly legal: Legal
  readonly catalog: Catalog
  readonly dispatch: (action: Action) => void
}

export function DraftBoard({ state, legal, catalog, dispatch }: DraftBoardProps) {
  const still = useMedia("(prefers-reduced-motion: reduce)")
  // Local on purpose: after a reload the result is already there and nothing spins again.
  const [revealing, setRevealing] = useState(false)
  const [choice, setChoice] = useState<SlotChoice | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const moveFocus = useRef(false)

  // After each step of the draft, so the keyboard lands on the next thing to do.
  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    root.current?.querySelector<HTMLElement>("[data-focus]")?.focus()
  })

  const act = (action: Action) => {
    moveFocus.current = true
    dispatch(action)
  }
  const spin = (t: "spin" | "reroll") => {
    setRevealing(!still)
    act({ t })
  }
  const stop = useCallback(() => {
    moveFocus.current = true
    setRevealing(false)
  }, [])

  const pick = (playerId: string, slot: Slot) => {
    setChoice(null)
    act({ t: "pick", playerId, slot })
  }
  const tap = (option: PlayerOption) => {
    const player = findPlayer(catalog, option.playerId)
    const slot = tapSlot(option, player.role)
    if (slot === null) setChoice({ player, option })
    else pick(option.playerId, slot)
  }

  const visible = ratingsVisible(state)
  const parts = ovrParts(state, catalog, ME, null)
  const offered = state.offer === null ? null : findTeam(catalog, state.offer)

  const panel = () => {
    if (revealing && offered) {
      const codes = catalog.seasons.flatMap(({ teamIds }) => teamIds.map((id) => findTeam(catalog, id).short))
      return (
        <Wheel
          key={`${state.counters.wheel}:${state.counters.coach}`}
          codes={flickerCodes(codes, offered.short)}
          result={{ code: offered.short, name: offered.name }}
          spinningLabel={draft.spin.spinning}
          onDone={stop}
        />
      )
    }
    switch (state.phase) {
      case "spin":
      case "coachSpin":
        return <IdlePanel state={state} catalog={catalog} onSpin={() => spin("spin")} />
      case "pick":
        return (
          offered && (
            <TeamList key={offered.id} catalog={catalog} teamId={offered.id} options={legal.options} onPick={tap} />
          )
        )
      case "coachTake":
        return offered && <CoachPanel key={offered.id} catalog={catalog} teamId={offered.id} />
      case "ready":
        return (
          <ReadyPanel
            catalog={catalog}
            parts={parts}
            starterIds={starterIds(state.slots)}
            table={predictTable(state, catalog)}
            coachName={catalog.teams.find(({ coach }) => coach.id === state.coachId)?.coach.name}
            budget={legal.budget}
          />
        )
      // The screen sends these to Practice or to the season before the board is drawn.
      case "build":
      case "between":
      case "midOffer":
      case "midPick":
      case "done":
        return null
    }
  }

  return (
    <div className="draft" ref={root}>
      <DraftHeader state={state} catalog={catalog} parts={parts} ratingsVisible={visible} />
      <TeamStrip state={state} catalog={catalog} parts={parts} ratingsVisible={visible} />
      <LeagueRow
        catalog={catalog}
        draftSeed={state.config.draftSeed}
        seasonId={state.seasonId}
        teamId={state.replacedTeamId}
        disabled={revealing || !legal.actions.includes("league")}
        onChange={(seasonId, teamId) => dispatch({ t: "league", seasonId, teamId })}
      />
      <div className="draft__stage">
        <StoreNotices />
        <div className="draft__view">{panel()}</div>
      </div>
      <p className="visually-hidden" role="status">
        {revealing
          ? draft.spin.spinning
          : offered && draft.spin.landed(offered.name, seasonNumber(catalog, offered.seasonId))}
      </p>
      <div className="draft__bar">
        <ActionBar hint={draftHint(state, legal)}>
          <DraftActions
            state={state}
            catalog={catalog}
            legal={legal}
            revealing={revealing}
            onSpin={spin}
            onStop={stop}
            onAct={act}
          />
        </ActionBar>
      </div>
      <SlotSheet choice={choice} onChoose={pick} onClose={() => setChoice(null)} />
    </div>
  )
}
