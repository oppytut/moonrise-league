import type { PlayerStat, SeriesResult, Standing } from "@moonrise/engine"
import { useState } from "react"
import { shell } from "../copy/id/shell.ts"
import { Broadcast } from "./broadcast.tsx"
import raw from "./fixture.json?raw"
import type { BeforeAfter, BroadcastNames, BroadcastSettings, FormSteps } from "./model.ts"

interface Fixture {
  readonly seed: string
  readonly stageId: string
  readonly series: SeriesResult
  readonly form: readonly [FormSteps, FormSteps]
  readonly earlier: { readonly series: SeriesResult; readonly form: readonly [FormSteps, FormSteps] }
  readonly results: readonly SeriesResult[]
  readonly table: BeforeAfter<Standing>
  readonly stats: BeforeAfter<PlayerStat>
  readonly names: BroadcastNames
}

const fixture: Fixture = JSON.parse(raw)

/**
 * Fills the viewport the way the season screen will, footer included.
 * Before the hash, `?pekan` adds the earlier sweep of the same week and `?libur` leaves `me` without a match.
 */
export default function BroadcastDemo() {
  const [settings, setSettings] = useState<BroadcastSettings>({ speed: 1, highlights: true })
  const [shownCount, setShownCount] = useState(0)
  const [run, setRun] = useState(0)
  const decider = { result: fixture.series, form: fixture.form }
  const earlier = { result: fixture.earlier.series, form: fixture.earlier.form }
  const query = new URLSearchParams(location.search)
  const series = query.has("pekan") ? [earlier, decider] : [decider]

  return (
    <div className="bc-demo" data-shown={shownCount}>
      <div className="bc-demo__screen">
        <Broadcast
          key={run}
          stageId={fixture.stageId}
          seed={fixture.seed}
          series={query.has("libur") ? [] : series}
          results={fixture.results}
          table={fixture.table}
          stats={fixture.stats}
          names={fixture.names}
          settings={settings}
          onSettingsChange={setSettings}
          onStageShown={() => setShownCount((count) => count + 1)}
          onContinue={() => setRun((value) => value + 1)}
        />
      </div>
      <footer className="site-footer">{shell.footer}</footer>
    </div>
  )
}
