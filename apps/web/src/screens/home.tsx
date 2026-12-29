import { ENGINE_VERSION, type Mode } from "@moonrise/engine"
import { useState } from "react"
import { appStore } from "../app-store.ts"
import { PRODUCT_NAME } from "../brand.ts"
import { type CatalogState, retryCatalog, useCatalog } from "../catalog.ts"
import { home } from "../copy/id/home.ts"
import { navigate, type RoutePath } from "../router.tsx"
import { SampleBadge } from "../sample-badge.tsx"
import { newConfig } from "../store/config.ts"
import { type HistoryEntry, type SavedRun, stagesPlayed } from "../store/records.ts"
import { useStore } from "../store/use-store.ts"
import { Button } from "../ui/button.tsx"
import { MoonRow } from "../ui/moon-row.tsx"
import { Notice } from "../ui/notice.tsx"
import { Sheet } from "../ui/sheet.tsx"
import "./home.css"

const MODES: readonly Mode[] = ["normal", "hard", "practice"]
const EMPTY_SEASON_MOONS = 16
const DAY_MS = 24 * 60 * 60 * 1000

const sameSeason = (run: SavedRun, entry: HistoryEntry): boolean =>
  run.config.draftSeed === entry.config.draftSeed && run.config.seasonSeed === entry.config.seasonSeed

const bestSeason = (entries: readonly HistoryEntry[]): HistoryEntry | undefined =>
  [...entries].sort(
    (a, b) => a.summary.place[0] - b.summary.place[0] || b.summary.won - a.summary.won || b.finishedAt - a.finishedAt,
  )[0]

const screenOf = (run: SavedRun): RoutePath => {
  if (run.actions.some((action) => action.t === "start")) return "/musim"
  return run.config.mode === "practice" ? "/latihan" : "/draft"
}

export default function Home() {
  const { ready, run, history, notices } = useStore(appStore)
  const catalog = useCatalog()
  const [typedName, setTypedName] = useState<string | null>(null)
  const [pending, setPending] = useState<Mode | null>(null)

  const savedName = run?.name ?? history[0]?.name ?? ""
  const name = typedName ?? (savedName === home.name.fallback ? "" : savedName)
  const canStart = ready && catalog.status === "ready"
  const finished =
    run !== null && run.watched >= stagesPlayed(run.actions) && history.some((entry) => sameSeason(run, entry))
  const outdated =
    run !== null &&
    catalog.status === "ready" &&
    (run.config.catalogVersion !== catalog.digest || run.config.engineVersion !== ENGINE_VERSION)
  const resumable = run !== null && !finished && !outdated ? run : null
  const best = bestSeason(history.filter((entry) => resumable === null || !sameSeason(resumable, entry)))

  const start = (mode: Mode) => {
    if (catalog.status !== "ready") return
    appStore.begin(
      { config: newConfig(mode, catalog.digest), actions: [], name: name.trim() || home.name.fallback },
      catalog.catalog,
    )
    navigate(mode === "practice" ? "/latihan" : "/draft")
  }
  const choose = (mode: Mode) => (run && !finished ? setPending(mode) : start(mode))

  return (
    <div className="screen home">
      <header className="home__hero">
        <div className="home__title">
          <h1 className="wordmark">
            {PRODUCT_NAME.split(" ").map((word) => (
              <span key={word}>{word} </span>
            ))}
          </h1>{" "}
          <SampleBadge />
        </div>
        <p className="home__tagline">{home.tagline}</p>
        <BestSeason entry={best} />
      </header>

      <div className="home__play">
        {resumable && <ResumeCard run={resumable} disabled={!canStart} />}
        {run && outdated && !finished && (
          <Notice tone="warning" title={home.mismatch.title}>
            {home.mismatch.body}
          </Notice>
        )}
        {notices.map((code) => (
          <Notice
            key={code}
            tone={code === "settings-discarded" ? "info" : "warning"}
            title={home.notices[code].title}
            onDismiss={() => appStore.dismissNotice(code)}
            action={
              code === "other-tab" || code === "newer-version" ? (
                <Button onClick={() => location.reload()}>{home.reload}</Button>
              ) : undefined
            }
          >
            {home.notices[code].body}
          </Notice>
        ))}
        <CatalogStatus status={catalog.status} />

        <label className="home__name">
          <span>{home.name.label}</span>
          <input
            type="text"
            value={name}
            placeholder={home.name.placeholder}
            maxLength={16}
            autoComplete="nickname"
            enterKeyHint="done"
            onChange={(event) => setTypedName(event.target.value)}
          />
        </label>

        <section className="home__modes" aria-labelledby="modes-title">
          <h2 id="modes-title">{home.start}</h2>
          {MODES.map((mode) => (
            <Button key={mode} block className="mode" disabled={!canStart} onClick={() => choose(mode)}>
              <ModeMark mode={mode} />
              <span className="mode__text">
                <span className="mode__name">{home.modes[mode].name}</span>
                <span className="mode__line">{home.modes[mode].line}</span>
              </span>
            </Button>
          ))}
        </section>

        <nav className="home__links" aria-label={home.links.label}>
          <a href="#/hasil">{home.links.history}</a>
          <a href="#/cara-main">{home.links.how}</a>
          <a href="#/tentang">{home.links.about}</a>
        </nav>
      </div>

      <Sheet
        open={pending !== null}
        title={home.confirm.title}
        onClose={() => setPending(null)}
        footer={
          pending && (
            <>
              <Button variant="quiet" onClick={() => setPending(null)}>
                {home.confirm.cancel}
              </Button>
              <Button disabled={!canStart} onClick={() => start(pending)}>
                {home.confirm.replace(pending)}
              </Button>
            </>
          )
        }
      >
        <p>{home.confirm.body}</p>
      </Sheet>
    </div>
  )
}

function BestSeason({ entry }: { entry: HistoryEntry | undefined }) {
  const moons = entry?.summary.moons ?? []
  return (
    <div className="home__best">
      <MoonRow
        total={moons.length || EMPTY_SEASON_MOONS}
        results={moons.map((won) => (won ? "win" : "loss"))}
        label={home.best.title}
      />
      {entry ? (
        <p>
          <strong>{home.best.title}</strong>
          {home.best.line(entry.summary.place, entry.summary.won, entry.summary.lost, entry.summary.mode)}
        </p>
      ) : (
        <p>{home.best.empty}</p>
      )}
    </div>
  )
}

function ResumeCard({ run, disabled }: { run: SavedRun; disabled: boolean }) {
  const started = run.actions.some((action) => action.t === "start")
  const progress = !started
    ? home.resume.drafting
    : run.watched === 0
      ? home.resume.notStarted
      : home.resume.watched(run.watched)
  const days = Math.max(0, Math.floor((Date.now() - run.savedAt) / DAY_MS))
  return (
    <section className="resume" aria-labelledby="resume-title">
      <div>
        <h2 id="resume-title">{home.resume.title}</h2>
        <p className="resume__owner">{home.resume.owner(run.config.mode, run.name)}</p>
        <p className="resume__progress">
          {progress} {home.resume.age(days)}
        </p>
      </div>
      <Button variant="primary" block disabled={disabled} onClick={() => navigate(screenOf(run))}>
        {home.resume.action}
      </Button>
    </section>
  )
}

function CatalogStatus({ status }: { status: CatalogState["status"] }) {
  switch (status) {
    case "ready":
      return null
    case "loading":
      return (
        <p className="home__loading" role="status">
          {home.catalog.loading}
        </p>
      )
    case "failed":
      return (
        <Notice
          tone="warning"
          title={home.catalog.failedTitle}
          action={<Button onClick={retryCatalog}>{home.catalog.retry}</Button>}
        >
          {home.catalog.failed}
        </Notice>
      )
  }
}

function ModeMark({ mode }: { mode: Mode }) {
  return (
    <svg className="mode__mark" data-mode={mode} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      {mode === "practice" && <path d="M12 2a10 10 0 0 1 0 20z" />}
    </svg>
  )
}
