import { findTeam, ME, type RunState } from "@moonrise/engine"
import { Play } from "lucide-react"
import { useId, useMemo, useState } from "react"
import type { BroadcastNames } from "../broadcast/model.ts"
import { useMedia } from "../broadcast/use-media.ts"
import { broadcastCopy } from "../copy/id/broadcast.ts"
import { season as copy } from "../copy/id/season.ts"
import { ovrText } from "../format.ts"
import { navigate } from "../router.tsx"
import { StoreNotices } from "../store-notices.tsx"
import { ActionBar } from "../ui/action-bar.tsx"
import { Button } from "../ui/button.tsx"
import { MoonRow } from "../ui/moon-row.tsx"
import { TabBar, type TabItem, tabIds } from "../ui/tab-bar.tsx"
import { VerdictBadge, type VerdictBadgeProps } from "../ui/verdict-badge.tsx"
import { Bracket } from "./bracket-view.tsx"
import { CheckpointSheet } from "./checkpoint.tsx"
import { SeasonHeader } from "./header.tsx"
import { Lineup } from "./lineup.tsx"
import {
  baseOvr10,
  checkpointKey,
  type Exit,
  type NextStage,
  nextStage,
  outlook,
  positionOf,
  reserveForm,
  type StageKind,
  seasonStages,
  stageKind,
  swapOffers,
} from "./model.ts"
import { seasonNames } from "./names.ts"
import { OvrSheet } from "./ovr-sheet.tsx"
import { SeasonCrest } from "./season-crest.tsx"
import type { SeasonViewProps } from "./season-flow.tsx"
import { SeasonStandings } from "./standings.tsx"

type Tab = "lineup" | "table" | "bracket"

export function Between(props: SeasonViewProps) {
  const { state, legal, run, catalog, dispatch, markWatched } = props
  const stageId = state.stage ?? ""
  const kind = stageKind(stageId)
  const isWide = useMedia("(min-width: 1024px)")
  const idBase = useId()
  const [chosenTab, setTab] = useState<Tab | null>(null)
  const [keptKey, setKeptKey] = useState<string | null>(null)
  const [ovrOpen, setOvrOpen] = useState(false)

  const view = useMemo(() => outlook(state, catalog), [state, catalog])
  const next = useMemo(() => nextStage(state, catalog), [state, catalog])
  const reserve = useMemo(() => reserveForm(state, catalog, legal.swaps), [state, catalog, legal])
  const names = useMemo(() => seasonNames(catalog, state.coachId, run.name), [catalog, state.coachId, run.name])
  const offers = useMemo(() => swapOffers(state.slots, legal.swaps), [state, legal])
  const key = checkpointKey(state)
  const isOut = view.exit !== null
  const position = positionOf(state.table, ME)
  const ovr10 = next.ovr10 ?? baseOvr10(state, catalog)

  const finish = () => {
    let current = state
    while (current.phase !== "done") current = dispatch({ t: "play" })
    markWatched(seasonStages(state, catalog).length)
    navigate("/hasil")
  }

  const tabs: readonly TabItem<Tab>[] = [
    ...(kind === "week" ? [] : [{ id: "bracket", label: copy.tabs.bracket } as const]),
    { id: "lineup", label: copy.tabs.lineup },
    { id: "table", label: copy.tabs.table },
  ]
  const tab = chosenTab ?? (kind === "week" ? "lineup" : "bracket")

  const lineup = (
    <Lineup state={state} catalog={catalog} parts={next.parts} reserveForm={reserve}>
      {offers.length > 0 && (
        <Button block onClick={() => setKeptKey(null)}>
          {copy.lineup.advice}
        </Button>
      )}
    </Lineup>
  )
  const table =
    state.table.length === 0 ? (
      <p className="musim-note musim-table">{copy.table.empty}</p>
    ) : (
      <section className="musim-table" aria-label={copy.table.title}>
        <SeasonStandings table={state.table} names={names} />
      </section>
    )
  const bracket = kind !== "week" && (
    <Bracket kind={kind} state={state} next={next.series} catalog={catalog} names={names} />
  )
  const status = (
    <section className="musim__status">
      <div className="musim__moons">
        <MoonRow total={view.moonTotal} results={view.moons} label={copy.moons} />
      </div>
      <dl className="musim-stats">
        <div>
          <dt>{copy.stats.position}</dt>
          <dd>{position ? copy.stats.positionValue(position.rank, position.of) : copy.stats.none}</dd>
        </div>
        <div>
          <dt>{copy.stats.record}</dt>
          <dd>{position ? `${position.won}\u2013${position.lost}` : copy.stats.none}</dd>
        </div>
        <div>
          <dt>{copy.stats.ovr}</dt>
          <dd>
            {next.parts.length === 0 ? (
              ovrText(ovr10)
            ) : (
              <button
                type="button"
                className="musim-stats__ovr"
                aria-label={`${copy.stats.ovr} ${ovrText(ovr10)}. ${copy.stats.ovrHint}`}
                onClick={() => setOvrOpen(true)}
              >
                {ovrText(ovr10)}
              </button>
            )}
          </dd>
        </div>
      </dl>
      {view.exit ? (
        <OutCard exit={view.exit} medal={medalOf(view.exit, state)} />
      ) : (
        <NextCard next={next} state={state} catalog={catalog} names={names} />
      )}
    </section>
  )

  return (
    <div className="musim" data-view="between" data-kind={kind} data-stage={stageId} data-out={isOut || undefined}>
      <SeasonHeader
        title={broadcastCopy.stage(stageId)}
        owner={run.name}
        state={state}
        catalog={catalog}
        status={view.exit ? copy.out.status[view.exit.kind] : undefined}
      />
      <StoreNotices />
      {isWide ? (
        <div className="musim__body musim__body--wide">
          <div className="musim__column">
            {status}
            {kind !== "week" && lineup}
          </div>
          {kind === "week" ? (
            <>
              <div className="musim__column">{lineup}</div>
              <div className="musim__column">{table}</div>
            </>
          ) : (
            <div className="musim__column musim__column--bracket">{bracket}</div>
          )}
        </div>
      ) : (
        <div className="musim__body">
          {status}
          <TabBar label={copy.tabs.label} idBase={idBase} tabs={tabs} active={tab} onSelect={setTab} />
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling tab panel must be reachable by keyboard */}
          <div className="musim__panel" role="tabpanel" tabIndex={0} {...panelIds(idBase, tab)}>
            {tab === "lineup" && lineup}
            {tab === "table" && table}
            {tab === "bracket" && bracket}
          </div>
        </div>
      )}
      <div className="musim__bar">
        <ActionBar hint={copy.saved}>
          {isOut ? (
            <Button variant="primary" onClick={finish}>
              {copy.out.action}
            </Button>
          ) : (
            <Button variant="primary" onClick={() => dispatch({ t: "play" })}>
              <Play aria-hidden size={16} />
              {playLabel(kind, stageId, next)}
            </Button>
          )}
        </ActionBar>
      </div>
      <CheckpointSheet
        open={offers.length > 0 && keptKey !== key}
        offers={offers}
        state={state}
        catalog={catalog}
        parts={next.parts}
        onSwap={(role) => dispatch({ t: "swap", role })}
        onKeep={() => setKeptKey(key)}
      />
      <OvrSheet
        open={ovrOpen}
        ovr10={ovr10}
        parts={next.parts}
        catalog={catalog}
        state={state}
        onClose={() => setOvrOpen(false)}
      />
    </div>
  )
}

const panelIds = (idBase: string, tab: Tab) => ({
  id: tabIds(idBase, tab).panel,
  "aria-labelledby": tabIds(idBase, tab).tab,
})

function playLabel(kind: StageKind, stageId: string, next: NextStage): string {
  if (next.matches.length === 0) return copy.play.watch
  switch (kind) {
    case "week":
      return copy.play.week(stageId)
    case "playoffs":
      return copy.play.playoffs
    case "event":
      return copy.play.event
  }
}

interface NextCardProps extends Pick<SeasonViewProps, "state" | "catalog"> {
  readonly next: NextStage
  readonly names: BroadcastNames
}

function NextCard({ next, state, catalog, names }: NextCardProps) {
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  return (
    <section className="musim-next">
      <h2>{copy.next.title}</h2>
      {next.matches.length === 0 ? (
        <p className="musim-note">{copy.next.none}</p>
      ) : (
        <ul>
          {next.matches.map(({ seriesId, opponentId, opponentOvr10, bestOf }) => {
            const team = findTeam(catalog, opponentId)
            const position = positionOf(state.table, opponentId)
            const details = [
              copy.next.bestOf(bestOf),
              copy.next.ovr(ovrText(opponentOvr10)),
              season?.teamIds.includes(opponentId)
                ? position && copy.next.rank(position.rank, position.won, position.lost)
                : team.region,
            ].filter(Boolean)
            return (
              <li key={seriesId}>
                <SeasonCrest teamId={opponentId} names={names} size={34} />
                <strong>{team.name}</strong>
                <span>{details.join(" \u00b7 ")}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

type Medal = VerdictBadgeProps["verdict"]

/** The medal of the league, as on the result screen: only its two finalists reach the event. */
function medalOf({ kind }: Exit, state: RunState): Medal {
  if (kind !== "event") return kind
  return state.league[ME]?.[0] === 1 ? "champion" : "finalist"
}

function OutCard({ exit, medal }: { exit: Exit; medal: Medal }) {
  return (
    <section className="musim-out">
      <VerdictBadge verdict={medal} size={44} />
      <h2>{copy.out.title}</h2>
      <p>{copy.out[exit.kind](exit.place)}</p>
      <p className="musim-note">{copy.out.rest}</p>
    </section>
  )
}
