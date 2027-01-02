import type { Action, Mode } from "@moonrise/engine"
import { ArrowLeft, History, RotateCcw } from "lucide-react"
import { useMemo, useRef, useState } from "react"
import { appStore } from "../app-store.ts"
import { retryCatalog, useCatalog } from "../catalog.ts"
import { result as copy } from "../copy/id/result.ts"
import { SeasonHistory } from "../result/history.tsx"
import { seasonReport } from "../result/model.ts"
import { SeasonView } from "../result/season-view.tsx"
import { navigate } from "../router.tsx"
import { useRun } from "../run.ts"
import { SampleBadge } from "../sample-badge.tsx"
import { useStore } from "../store/use-store.ts"
import { StoreNotices } from "../store-notices.tsx"
import { Button } from "../ui/button.tsx"
import { Notice } from "../ui/notice.tsx"
import { Sheet } from "../ui/sheet.tsx"
import "../result/result.css"
import "../result/report.css"
import "../result/table.css"
import "../result/history.css"

export default function Result() {
  const { run, state, resume, history, practiceTeam, begin } = useRun()
  const { ready } = useStore(appStore)
  const catalog = useCatalog()
  const [pending, setPending] = useState<readonly Action[] | null>(null)
  const historySection = useRef<HTMLElement>(null)
  const showHistory = () => {
    historySection.current?.scrollIntoView()
    historySection.current?.focus({ preventScroll: true })
  }

  const isFinished = state?.phase === "done"
  const report = useMemo(() => {
    if (resume !== "over" || run === null || state?.phase !== "done" || catalog.status !== "ready") return null
    return seasonReport(run, state, catalog.catalog, copy.myTeam)
  }, [resume, run, state, catalog])

  const openPractice = (actions: readonly Action[]) => {
    begin("practice", actions)
    navigate("/latihan")
  }
  const practice = (actions: readonly Action[]) =>
    resume === "none" || resume === "over" ? openPractice(actions) : setPending(actions)
  const again = (mode: Mode) => {
    begin(mode)
    navigate(mode === "practice" ? "/latihan" : "/draft")
  }

  return (
    <div className="screen result" data-season={report ? true : undefined}>
      <header className="result__head">
        <a className="result__back" href="#/">
          <ArrowLeft aria-hidden size={24} />
          <span className="visually-hidden">{copy.back}</span>
        </a>
        <h1>{copy.title}</h1>
        <SampleBadge />
        {report && (
          <Button variant="quiet" className="result__jump" title={copy.history.title} onClick={showHistory}>
            <History aria-hidden size={22} />
            <span className="visually-hidden">{copy.history.jump}</span>
          </Button>
        )}
      </header>
      <StoreNotices />

      {!ready && <Loading />}
      {ready && run !== null && catalog.status === "loading" && <Loading />}
      {catalog.status === "failed" && (
        <Notice tone="warning" title={copy.failedTitle} action={<Button onClick={retryCatalog}>{copy.retry}</Button>}>
          {copy.failed}
        </Notice>
      )}
      {isFinished && resume !== "over" && <Unwatched />}

      {report && (
        <SeasonView
          myName={run?.name ?? copy.myTeam}
          summary={report.summary}
          report={report}
          actions={
            <div className="season__actions">
              <Button variant="primary" block onClick={() => again(report.summary.mode)}>
                <RotateCcw aria-hidden size={20} />
                {copy.again}
              </Button>
              {report.summary.mode === "practice" && practiceTeam && (
                <Button block onClick={() => openPractice(practiceTeam)}>
                  {copy.editTeam}
                </Button>
              )}
              <p>{copy.againHint(report.summary.mode)}</p>
            </div>
          }
        />
      )}

      {ready && (
        <SeasonHistory
          ref={historySection}
          entries={history}
          current={report ? run : null}
          catalog={catalog}
          onPractice={practice}
          empty={<EmptyHistory canStart={!report && !isFinished} />}
        />
      )}

      <Sheet
        open={pending !== null}
        title={copy.confirm.title}
        onClose={() => setPending(null)}
        footer={
          pending && (
            <>
              <Button variant="quiet" onClick={() => setPending(null)}>
                {copy.confirm.cancel}
              </Button>
              <Button onClick={() => openPractice(pending)}>{copy.confirm.replace}</Button>
            </>
          )
        }
      >
        <p>{copy.confirm.body}</p>
      </Sheet>
    </div>
  )
}

function Loading() {
  return (
    <p className="result__loading" role="status">
      {copy.loading}
    </p>
  )
}

function Unwatched() {
  return (
    <section className="unwatched" aria-labelledby="unwatched-title">
      <h2 id="unwatched-title">{copy.unwatched.title}</h2>
      <p>{copy.unwatched.body}</p>
      <Button variant="primary" block onClick={() => navigate("/musim")}>
        {copy.unwatched.action}
      </Button>
    </section>
  )
}

function EmptyHistory({ canStart }: { canStart: boolean }) {
  return (
    <div className="history__empty">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="28" />
        <circle cx="32" cy="32" r="3" />
      </svg>
      <h3>{copy.history.emptyTitle}</h3>
      <p>{copy.history.empty}</p>
      {canStart && (
        <Button variant="primary" block onClick={() => navigate("/")}>
          {copy.history.start}
        </Button>
      )}
    </div>
  )
}
