import { foldStats, type Highlight, ROLES } from "@moonrise/engine"
import { useEffect, useId, useRef, useState } from "react"
import { broadcastCopy as copy } from "../copy/id/broadcast.ts"
import { seriesWithin } from "../copy/id/stages.ts"
import { Button } from "../ui/button.tsx"
import { TabBar, type TabItem, tabIds } from "../ui/tab-bar.tsx"
import { commentary } from "./commentary.ts"
import { KillFeed } from "./kill-feed.tsx"
import { MatchMap } from "./match-map.tsx"
import { Detail, Statistics } from "./match-panels.tsx"
import { type BroadcastProps, mySide, playerName, type Side, teamName } from "./model.ts"
import { gamesDecided, seriesScore } from "./progress.ts"
import { ResultCard } from "./result-card.tsx"
import { FormLegend, Roster } from "./rosters.tsx"
import { Controls, Scoreboard } from "./scoreboard.tsx"
import { OtherResults, Standings } from "./table-panels.tsx"
import { Banner, type BannerItem, ObjectiveBanner, Ticker } from "./ticker.tsx"
import { useMedia } from "./use-media.ts"
import { usePlayback } from "./use-playback.ts"
import "./broadcast.css"
import "./match-map.css"
import "./overlays.css"
import "./panels.css"

type Tab = "map" | "table" | "results" | "stats" | "detail"

const TABS: readonly TabItem<Tab>[] = [
  { id: "map", label: copy.tabMap },
  { id: "table", label: copy.tabTable },
  { id: "results", label: copy.tabResults },
  { id: "stats", label: copy.tabStats },
  { id: "detail", label: copy.tabDetail },
]

export type { BroadcastProps } from "./model.ts"

/** Mount with a new `key` for each stage. */
export function Broadcast(props: BroadcastProps) {
  return props.series.length === 0 ? <StageWithoutMe {...props} /> : <Match {...props} />
}

function useStageShown(isShown: boolean, onStageShown: () => void) {
  const reported = useRef(false)
  useEffect(() => {
    if (!isShown || reported.current) return
    reported.current = true
    onStageShown()
  }, [isShown, onStageShown])
}

function StageWithoutMe({ stageId, results, table, names, onStageShown, onContinue }: BroadcastProps) {
  useStageShown(true, onStageShown)
  return (
    <section className="bc" aria-label={copy.screen}>
      <header className="bc-head">
        <h1>{copy.stage(stageId)}</h1>
      </header>
      <div className="bc-panel">
        <p>{copy.noSeries}</p>
        <OtherResults results={results} names={names} />
        <Standings table={table} names={names} isStageShown />
      </div>
      {onContinue && (
        <div className="bc-controls">
          <Button variant="primary" block onClick={onContinue}>
            {copy.continue}
          </Button>
        </div>
      )}
    </section>
  )
}

function Match(props: BroadcastProps) {
  const { stageId, seed, series: mySeries, results, table, stats, names, settings } = props
  const [banners, setBanners] = useState<readonly (BannerItem & { id: number })[]>([])
  const nextBanner = useRef(0)
  const [chosenTab, setTab] = useState<Tab>("map")
  const isWide = useMedia("(min-width: 1024px)")
  const idBase = useId()

  const playback = usePlayback({
    stage: mySeries.map(({ result }) => result),
    seed,
    speed: settings.speed,
    highlightsOnly: settings.highlights,
    reducedMotion: useMedia("(prefers-reduced-motion: reduce)"),
    onMoment: (moment: Highlight) => {
      const playerId = playback.series.lineups[moment.side][moment.role]
      const isMine = moment.side === mySide(playback.series)
      const id = nextBanner.current++
      setBanners((queue) => [...queue, { id, moment, isMine, player: playerName(names, playerId) }])
    },
  })
  const { cursor, game } = playback
  const current = mySeries[cursor.series]
  if (!current) throw new RangeError(`no series at ${cursor.series}`)
  const { result } = current
  const mine = mySide(result)
  const theirs: Side = mine === 0 ? 1 : 0
  const events = game.events.slice(0, playback.events)
  const live = foldStats(events)
  const killsOf = (side: Side) => ROLES.reduce((sum, role) => sum + live[side][role].kills, 0)
  const decided = gamesDecided(cursor)
  const wins = seriesScore(result, decided)
  const isStageShown = cursor.kind === "done"
  useStageShown(isStageShown, props.onStageShown)

  const event = events.at(-1)
  const line =
    cursor.kind === "card"
      ? copy.seriesDone(teamName(names, result.teamIds[result.winner]).name)
      : event
        ? commentary(event, result, names)
        : copy.opening
  const tab = isWide && chosenTab === "map" ? "table" : chosenTab
  const tabs = isWide ? TABS.slice(1) : TABS
  const tabBar = <TabBar label={copy.tabs} idBase={idBase} tabs={tabs} active={tab} onSelect={setTab} />
  const matchPanel = { names, series: current, mine, gameIndex: cursor.game, events, decided }
  const panelProps = (id: Tab) => ({
    role: "tabpanel",
    id: tabIds(idBase, id).panel,
    "aria-labelledby": tabIds(idBase, id).tab,
  })
  const [banner] = banners
  const objectiveIndex = events.findLastIndex(({ k }) => k === "turtle" || k === "lord")
  const objective = cursor.kind === "game" ? events[objectiveIndex] : undefined
  const killFeed = <KillFeed names={names} result={result} mine={mine} events={events} />

  return (
    <section className="bc" aria-label={copy.screen} data-kind={cursor.kind} data-series={cursor.series}>
      <header className="bc-head">
        <h1>
          {copy.stage(stageId)}
          <span>
            {[
              seriesWithin(result.id),
              copy.bestOf(result.bestOf),
              copy.game(game.no),
              mySeries.length > 1 && copy.seriesOf(cursor.series + 1, mySeries.length),
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </h1>
        <p className="bc-head__series num" data-testid="series-score">
          <span className="bc-head__label">{copy.series} </span>
          <span data-mine="true">{wins[mine]}</span>
          <span aria-hidden="true">–</span>
          <span data-mine="false">{wins[theirs]}</span>
        </p>
      </header>
      <Scoreboard
        names={names}
        teamIds={result.teamIds}
        ovr10={result.ovr10}
        mine={mine}
        kills={[killsOf(0), killsOf(1)]}
        clock={playback.nodes.clock}
      />
      <Controls
        playing={playback.playing}
        done={isStageShown}
        settings={settings}
        onToggle={playback.togglePlaying}
        onSkip={() => {
          setBanners([])
          playback.skip()
        }}
        onSettingsChange={props.onSettingsChange}
        onContinue={props.onContinue}
      />
      <div className="bc-body">
        <div className="bc-match" hidden={!isWide && tab !== "map"} {...(isWide ? {} : panelProps("map"))}>
          <div className="bc-arena">
            {!isWide && killFeed}
            <MatchMap mine={mine} nodes={playback.nodes} />
            {banner && <Banner key={banner.id} item={banner} onDone={() => setBanners((queue) => queue.slice(1))} />}
            {(objective?.k === "turtle" || objective?.k === "lord") && (
              <ObjectiveBanner
                key={`${cursor.series}.${cursor.game}.${objectiveIndex}`}
                objective={objective.k}
                teamId={result.teamIds[objective.side]}
                names={names}
                isMine={objective.side === mine}
              />
            )}
            {cursor.kind !== "game" && (
              <ResultCard series={result} cursor={cursor} names={names} onNext={playback.advanceStep} />
            )}
          </div>
          <Roster names={names} series={current} side={mine} isMine stats={live[mine]} />
          <FormLegend />
          <Roster names={names} series={current} side={theirs} isMine={false} stats={live[theirs]} />
          {isWide && killFeed}
        </div>
        {(isWide || tab !== "map") && (
          <div className="bc-side">
            {isWide && tabBar}
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling tab panel must be reachable by keyboard */}
            <div className="bc-panel" {...panelProps(tab)} tabIndex={0}>
              {tab === "table" && <Standings table={table} names={names} isStageShown={isStageShown} />}
              {tab === "results" && <OtherResults results={results} names={names} />}
              {tab === "stats" && (
                <Statistics
                  {...matchPanel}
                  season={stats}
                  isLive={cursor.kind === "game"}
                  isStageShown={isStageShown}
                />
              )}
              {tab === "detail" && <Detail {...matchPanel} />}
            </div>
          </div>
        )}
      </div>
      <Ticker
        line={line}
        isMine={cursor.kind === "card" ? result.winner === mine : event ? event.side === mine : null}
      />
      {!isWide && tabBar}
    </section>
  )
}
