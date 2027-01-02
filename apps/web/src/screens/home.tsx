import type { Action, Legal, Mode } from "@moonrise/engine"
import { ChevronRight, Dumbbell, type LucideIcon, Moon, Star } from "lucide-react"
import { useState } from "react"
import { appStore } from "../app-store.ts"
import { PRODUCT_NAME } from "../brand.ts"
import { type CatalogState, retryCatalog, useCatalog } from "../catalog.ts"
import { home } from "../copy/id/home.ts"
import { navigate, type RoutePath } from "../router.tsx"
import { useRun } from "../run.ts"
import { SampleBadge } from "../sample-badge.tsx"
import { type HistoryEntry, type SavedRun, stagesPlayed } from "../store/records.ts"
import { useStore } from "../store/use-store.ts"
import { BrandMark } from "../ui/brand-mark.tsx"
import { Button } from "../ui/button.tsx"
import { MoonRow } from "../ui/moon-row.tsx"
import { Notice } from "../ui/notice.tsx"
import { Sheet } from "../ui/sheet.tsx"
import "./home.css"

const MODES: readonly Mode[] = ["normal", "hard", "practice"]
const MODE_ICONS: Readonly<Record<Mode, LucideIcon>> = { normal: Moon, hard: Star, practice: Dumbbell }
/* One emblem per mode: a moon disc with points, a shield for the hard way, a plain hexagon for training. */
const MODE_EMBLEMS: Readonly<Record<Mode, string>> = {
  normal: "M24 1 31 7 41 7 41 17 47 24 41 31 41 41 31 41 24 47 17 41 7 41 7 31 1 24 7 17 7 7 17 7Z",
  hard: "M24 1 44 7V26C44 36 36 43 24 47 12 43 4 36 4 26V7Z",
  practice: "M24 1 44 12.5V35.5L24 47 4 35.5V12.5Z",
}
const EMPTY_SEASON_MOONS = 16
const DAY_MS = 24 * 60 * 60 * 1000

const bestSeason = (entries: readonly HistoryEntry[]): HistoryEntry | undefined =>
  [...entries].sort(
    (a, b) => a.summary.place[0] - b.summary.place[0] || b.summary.won - a.summary.won || b.finishedAt - a.finishedAt,
  )[0]

const hasStarted = (run: SavedRun): boolean => run.actions.some((action) => action.t === "start")

const screenOf = (run: SavedRun): RoutePath => {
  if (hasStarted(run)) return "/musim"
  return run.config.mode === "practice" ? "/latihan" : "/draft"
}

export default function Home() {
  const { ready, notices } = useStore(appStore)
  const { run, legal, resume, history, practiceTeam, begin } = useRun()
  const catalog = useCatalog()
  const [typedName, setTypedName] = useState<string | null>(null)
  const [pending, setPending] = useState<Mode | null>(null)

  const savedName = run?.name ?? history[0]?.name ?? ""
  const name = typedName ?? (savedName === home.name.fallback ? "" : savedName)
  const canStart = ready && catalog.status === "ready"

  const start = (mode: Mode, actions: readonly Action[] = []) => {
    begin(mode, actions, name.trim() || home.name.fallback)
    navigate(mode === "practice" ? "/latihan" : "/draft")
  }
  const choose = (mode: Mode) => (resume === "none" || resume === "over" ? start(mode) : setPending(mode))

  return (
    <div className="screen home">
      <header className="home__hero">
        <div className="home__brand">
          <BrandMark size={88} className="home__mark" />
          <h1 className="wordmark">
            {PRODUCT_NAME.split(" ").map((word) => (
              <span key={word}>{word} </span>
            ))}
          </h1>
        </div>
        <p className="home__tagline">{home.tagline}</p>
        <SampleBadge />
        <BestSeason entry={bestSeason(history)} />
      </header>

      <div className="home__play">
        {run && resume === "resumable" && <ResumeCard run={run} legal={legal} disabled={!canStart} />}
        {resume === "blocked" && (
          <Notice
            tone="warning"
            title={home.mismatch.title}
            action={
              practiceTeam && <Button onClick={() => start("practice", practiceTeam)}>{home.mismatch.practice}</Button>
            }
          >
            {home.mismatch.body} {practiceTeam ? home.mismatch.nextWithTeam : home.mismatch.next}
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

        <section className="home__modes" aria-labelledby="modes-title">
          <h2 id="modes-title">{home.start}</h2>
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
          {MODES.map((mode) => (
            <Button
              key={mode}
              block
              className="mode"
              data-mode={mode}
              disabled={!canStart}
              onClick={() => choose(mode)}
            >
              <ModeMark mode={mode} />
              <span className="mode__text">
                <span className="mode__name">{home.modes[mode].name}</span>
                <span className="mode__line">{home.modes[mode].line}</span>
              </span>
              <ChevronRight className="mode__go" aria-hidden size={20} />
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

/** `legal` is null until the catalog is loaded, and only then a draft can be told from a complete team. */
function progressOf(run: SavedRun, legal: Legal | null): string {
  if (run.watched > 0) return home.resume.watched(run.watched)
  if (stagesPlayed(run.actions) > 0) return home.resume.unwatched
  if (hasStarted(run)) return home.resume.started
  if (legal === null) return ""
  return legal.actions.includes("start") ? home.resume.complete : home.resume.drafting
}

interface ResumeCardProps {
  run: SavedRun
  legal: Legal | null
  disabled: boolean
}

function ResumeCard({ run, legal, disabled }: ResumeCardProps) {
  const days = Math.max(0, Math.floor((Date.now() - run.savedAt) / DAY_MS))
  return (
    <section className="resume" aria-labelledby="resume-title">
      <div>
        <h2 id="resume-title">{home.resume.title}</h2>
        <p className="resume__owner">{home.resume.owner(run.config.mode, run.name)}</p>
        <p className="resume__progress">
          {progressOf(run, legal)} {home.resume.age(days)}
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
  const Icon = MODE_ICONS[mode]
  return (
    <span className="mode__mark">
      <svg className="mode__emblem" viewBox="0 0 48 48" aria-hidden="true">
        <path d={MODE_EMBLEMS[mode]} />
      </svg>
      <Icon className="mode__icon" aria-hidden size={22} />
    </span>
  )
}
