import { useEffect } from "react"
import { retryCatalog, useCatalog } from "../catalog.ts"
import { season as copy } from "../copy/id/season.ts"
import { useRun } from "../run.ts"
import { seasonRedirect } from "../season/model.ts"
import { SeasonFlow } from "../season/season-flow.tsx"
import { Button } from "../ui/button.tsx"
import { Notice } from "../ui/notice.tsx"

export default function Season() {
  const run = useRun()
  const catalog = useCatalog()
  const redirect = seasonRedirect(run)

  // replace, not push: going back must not land here and be sent away again.
  // After every render: while the next screen is still loading this one stays mounted and can be shown again.
  useEffect(() => {
    if (redirect) location.replace(`#${redirect}`)
  })

  if (run.status === "failed")
    return (
      <div className="screen">
        <h1>{copy.title}</h1>
        <Notice tone="warning" title={copy.failedTitle} action={<Button onClick={retryCatalog}>{copy.retry}</Button>}>
          {copy.failed}
        </Notice>
      </div>
    )

  if (redirect || run.status !== "ready" || run.run === null || catalog.status !== "ready")
    return (
      <div className="screen">
        <p role="status">{redirect ? copy.redirecting : copy.loading}</p>
      </div>
    )

  return (
    <SeasonFlow
      key={`${run.state.config.draftSeed}:${run.state.config.seasonSeed}`}
      state={run.state}
      legal={run.legal}
      run={run.run}
      watched={run.watched}
      catalog={catalog.catalog}
      dispatch={run.dispatch}
      markWatched={run.markWatched}
    />
  )
}
