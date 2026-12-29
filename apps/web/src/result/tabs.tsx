import { useId, useState } from "react"
import { result as copy } from "../copy/id/result.ts"
import { TabBar, type TabItem, tabIds } from "../ui/tab-bar.tsx"
import { BracketPanel } from "./brackets.tsx"
import { MatchesPanel } from "./matches.tsx"
import type { SeasonReport } from "./model.ts"
import { StandingsPanel, StatsPanel } from "./tables.tsx"
import { TeamsPanel } from "./teams.tsx"

type TabId = "table" | "playoffs" | "event" | "stats" | "matches" | "teams"

const TABS: readonly TabItem<TabId>[] = [
  { id: "table", label: copy.tabs.table },
  { id: "playoffs", label: copy.tabs.playoffs },
  { id: "event", label: copy.tabs.event },
  { id: "stats", label: copy.tabs.stats },
  { id: "matches", label: copy.tabs.matches },
  { id: "teams", label: copy.tabs.teams },
]

export function ReportTabs({ report }: { report: SeasonReport }) {
  const [active, setActive] = useState<TabId>("table")
  const idBase = useId()
  const ids = tabIds(idBase, active)
  return (
    <div className="report">
      <TabBar label={copy.tabs.label} idBase={idBase} tabs={TABS} active={active} onSelect={setActive} />
      <div className="report__panel" role="tabpanel" id={ids.panel} aria-labelledby={ids.tab}>
        <Panel tab={active} report={report} />
      </div>
    </div>
  )
}

function Panel({ tab, report }: { tab: TabId; report: SeasonReport }) {
  switch (tab) {
    case "table":
      return <StandingsPanel report={report} />
    case "playoffs":
      return (
        <BracketPanel series={report.playoffs} places={report.leaguePlaces} title={copy.league} names={report.names} />
      )
    case "event":
      return (
        <BracketPanel series={report.event} places={report.eventPlaces} title={report.eventName} names={report.names} />
      )
    case "stats":
      return <StatsPanel report={report} />
    case "matches":
      return <MatchesPanel report={report} />
    case "teams":
      return <TeamsPanel report={report} />
  }
}
