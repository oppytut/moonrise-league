import type { Action, Catalog, Legal, RunState } from "@moonrise/engine"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { appStore } from "../app-store.ts"
import { Broadcast } from "../broadcast/broadcast.tsx"
import { season as copy } from "../copy/id/season.ts"
import { StoreNotices } from "../draft/store-notices.tsx"
import { type SavedRun, stagesPlayed } from "../store/records.ts"
import { useStore } from "../store/use-store.ts"
import { Between } from "./between.tsx"
import { MidSeason } from "./mid-season.tsx"
import { stageBroadcast } from "./model.ts"
import { seasonNames } from "./names.ts"
import "./season.css"

export interface SeasonViewProps {
  readonly state: RunState
  readonly legal: Legal
  readonly run: SavedRun
  readonly catalog: Catalog
  readonly dispatch: (action: Action) => RunState
  readonly markWatched: (stages: number) => void
}

export function SeasonFlow(props: SeasonViewProps & { readonly watched: number }) {
  const { state, run, watched } = props
  const played = stagesPlayed(run.actions)
  // The stage on air stays until "Lanjut", although it counts as watched as soon as it was shown.
  const [onAir, setOnAir] = useState<number | null>(null)
  if (onAir === null && watched < played) setOnAir(watched)
  const isOver = onAir === null && watched >= played && state.phase === "done"
  useFocusOnNewView(onAir ?? (state.phase === "midPick" ? "midOffer" : state.phase))

  // After every render: while the result screen is still loading this one stays mounted and can be shown again.
  useEffect(() => {
    if (isOver) location.replace("#/hasil")
  })

  if (onAir !== null) return <StageOnAir {...props} index={onAir} onContinue={() => setOnAir(null)} />
  if (isOver)
    return (
      <div className="screen">
        <p role="status">{copy.done}</p>
      </div>
    )
  return state.phase === "midOffer" || state.phase === "midPick" ? <MidSeason {...props} /> : <Between {...props} />
}

/** The pressed button leaves with its view; without this the focus would be lost with it. */
function useFocusOnNewView(view: string | number) {
  const shown = useRef(view)
  useEffect(() => {
    if (shown.current === view) return
    shown.current = view
    document.querySelector("main")?.focus({ preventScroll: true })
  }, [view])
}

function StageOnAir(props: SeasonViewProps & { readonly index: number; readonly onContinue: () => void }) {
  const { state, run, catalog, index, markWatched, onContinue } = props
  const { settings } = useStore(appStore)
  const { config, actions, name } = run
  const stage = useMemo(() => stageBroadcast({ config, actions }, index, catalog), [config, actions, index, catalog])
  const names = useMemo(() => seasonNames(catalog, state.coachId, name), [catalog, state.coachId, name])
  const onStageShown = useCallback(() => markWatched(index + 1), [markWatched, index])

  return (
    <div className="musim musim--air">
      <div className="musim__toast">
        <StoreNotices />
      </div>
      <Broadcast
        key={stage.stageId}
        stageId={stage.stageId}
        seed={config.seasonSeed}
        series={stage.series}
        results={stage.results}
        table={stage.table}
        stats={stage.stats}
        names={names}
        settings={settings}
        onSettingsChange={appStore.setSettings}
        onStageShown={onStageShown}
        onContinue={onContinue}
      />
    </div>
  )
}
