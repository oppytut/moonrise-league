import { type Legal, ME, ovrParts, type RunState, type Slot } from "@moonrise/engine"
import { ArrowLeft } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { type CatalogFile, retryCatalog, useCatalog } from "../catalog.ts"
import { practice } from "../copy/id/practice.ts"
import { CoachPicker } from "../practice/coach-picker.tsx"
import { LeagueChoice } from "../practice/league-choice.tsx"
import { PlayerPicker } from "../practice/player-picker.tsx"
import { buildPool, type PlayerCard } from "../practice/pool.ts"
import { TeamChips } from "../practice/team-chips.tsx"
import { type Target, TeamSlots } from "../practice/team-slots.tsx"
import { navigate } from "../router.tsx"
import { type RunCommands, type RunView, useRun } from "../run.ts"
import { SampleBadge } from "../sample-badge.tsx"
import { ActionBar } from "../ui/action-bar.tsx"
import { Button } from "../ui/button.tsx"
import { Notice } from "../ui/notice.tsx"
import { Sheet } from "../ui/sheet.tsx"
import "../practice/practice.css"

/** Where a player with this run belongs, or null when Practice itself can show something. */
function elsewhere({ status, run, state, resume }: RunView): "#/" | "#/draft" | "#/musim" | null {
  if (status === "blocked") return "#/"
  if (status !== "ready" || resume === "over") return null
  const started = run?.actions.some(({ t }) => t === "start") ?? false
  if (started) return "#/musim"
  return state.config.mode === "practice" ? null : "#/draft"
}

export default function Practice() {
  const view = useRun()
  const catalog = useCatalog()
  const target = elsewhere(view)

  // Replacing keeps the back button from bouncing. No dependency list: Suspense keeps this screen alive while the next
  // one loads, and coming back before that must redirect again.
  useEffect(() => {
    if (target) location.replace(target)
  })

  if (target) return null
  const { status, state, legal, resume } = view
  const building = status === "ready" && state.config.mode === "practice" && resume !== "over"

  return (
    <div className="screen practice">
      <header className="practice__head">
        <a className="practice__home" href="#/">
          <ArrowLeft aria-hidden size={18} />
          {practice.home}
        </a>
        <div className="practice__title">
          <h1>{practice.title}</h1>
          <SampleBadge />
        </div>
        <p>{practice.intro}</p>
      </header>

      {building && catalog.status === "ready" ? (
        <Builder catalog={catalog.catalog} state={state} legal={legal} dispatch={view.dispatch} />
      ) : (
        <Waiting catalogStatus={catalog.status} runStatus={status} begin={view.begin} />
      )}
    </div>
  )
}

interface WaitingProps {
  catalogStatus: ReturnType<typeof useCatalog>["status"]
  runStatus: RunView["status"]
  begin: RunCommands["begin"]
}

function Waiting({ catalogStatus, runStatus, begin }: WaitingProps) {
  if (catalogStatus === "failed") {
    return (
      <Notice
        tone="warning"
        title={practice.status.failedTitle}
        action={<Button onClick={retryCatalog}>{practice.status.retry}</Button>}
      >
        {practice.status.failed}
      </Notice>
    )
  }
  if (catalogStatus === "loading" || runStatus === "loading") {
    return (
      <p className="practice__status" role="status">
        {practice.status.loading}
      </p>
    )
  }
  return (
    <div className="practice__begin">
      <p>{practice.status.none}</p>
      <Button variant="primary" onClick={() => begin("practice")}>
        {practice.status.begin}
      </Button>
    </div>
  )
}

interface BuilderProps {
  catalog: CatalogFile
  state: RunState
  legal: Legal
  dispatch: RunCommands["dispatch"]
}

function Builder({ catalog, state, legal, dispatch }: BuilderProps) {
  const [target, setTarget] = useState<Target | null>(null)
  // A new sheet for every visit, so it never opens where the last list was scrolled to.
  const [visit, setVisit] = useState(0)
  const pool = useMemo(() => buildPool(catalog, practice.season), [catalog])
  const options = useMemo(() => new Map(legal.options.map((option) => [option.playerId, option])), [legal])
  const parts = useMemo(() => ovrParts(state, catalog, ME, null), [state, catalog])

  const cardOf = (slot: Slot): PlayerCard | null =>
    pool.players.find(({ player }) => player.id === state.slots[slot]) ?? null
  const players = {
    EXP: cardOf("EXP"),
    JGL: cardOf("JGL"),
    MID: cardOf("MID"),
    GOLD: cardOf("GOLD"),
    ROAM: cardOf("ROAM"),
    SUB: cardOf("SUB"),
  }
  const coach = pool.coaches.find((card) => card.coach.id === state.coachId) ?? null

  const open = (next: Target) => {
    setVisit((count) => count + 1)
    setTarget(next)
  }
  const close = () => setTarget(null)
  const setPlayer = (slot: Slot, playerId: string | null) => {
    if (playerId === null || state.slots[slot] !== playerId) dispatch({ t: "set", slot, playerId })
    close()
  }
  const setCoach = (coachId: string | null) => {
    if (state.coachId !== coachId) dispatch({ t: "setCoach", coachId })
    close()
  }
  const start = () => {
    dispatch({ t: "start" })
    navigate("/musim")
  }

  const left = legal.openSlots.length
  const canStart = legal.actions.includes("start")
  const filled = target !== null && (target === "COACH" ? state.coachId !== null : state.slots[target] !== null)

  return (
    <>
      <div className="practice__body">
        <section className="practice-team" aria-labelledby="practice-team-title">
          <h2 id="practice-team-title">{practice.team}</h2>
          <TeamChips catalog={catalog} parts={parts} />
          <TeamSlots players={players} options={options} coach={coach} onOpen={open} />
        </section>
        <div className="practice__side">
          <LeagueChoice
            catalog={catalog}
            seasons={pool.seasons}
            state={state}
            disabled={!legal.actions.includes("league")}
            onChoose={(seasonId, teamId) => dispatch({ t: "league", seasonId, teamId })}
          />
          <ActionBar hint={canStart ? practice.ready : state.coachId === null ? practice.coachOptional : undefined}>
            <Button variant="primary" disabled={!canStart} onClick={start}>
              {left > 0 ? practice.slotsLeft(left) : practice.start}
            </Button>
          </ActionBar>
        </div>
      </div>

      <Sheet
        key={visit}
        open={target !== null}
        title={target === null ? practice.title : practice.pickFor(target)}
        onClose={close}
        footer={
          filled && (
            <Button onClick={() => (target === "COACH" ? setCoach(null) : setPlayer(target, null))}>
              {target === "COACH" ? practice.picker.clearCoach : practice.picker.clearSlot}
            </Button>
          )
        }
      >
        {target === "COACH" ? (
          <CoachPicker pool={pool} selectedId={state.coachId} onPick={setCoach} />
        ) : (
          target !== null && (
            <PlayerPicker
              slot={target}
              pool={pool}
              options={options}
              selectedId={state.slots[target]}
              onPick={(playerId) => setPlayer(target, playerId)}
            />
          )
        )}
      </Sheet>
    </>
  )
}
