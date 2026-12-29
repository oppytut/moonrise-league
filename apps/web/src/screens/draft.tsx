import { useEffect } from "react"
import { retryCatalog, useCatalog } from "../catalog.ts"
import { draft } from "../copy/id/draft.ts"
import { DraftBoard } from "../draft/board.tsx"
import { redirectFor } from "../draft/model.ts"
import { useRun } from "../run.ts"
import { Button } from "../ui/button.tsx"
import { Notice } from "../ui/notice.tsx"
import "../draft/draft.css"
import "../draft/panels.css"

export default function Draft() {
  const { status, state, legal, dispatch } = useRun()
  const catalog = useCatalog()
  const redirect = redirectFor({ status, state })

  // replace, not push: going back must not land here and be sent away again.
  useEffect(() => {
    if (redirect) location.replace(`#${redirect}`)
  }, [redirect])

  if (status === "failed")
    return (
      <div className="screen">
        <h1>{draft.titles.normal}</h1>
        <Notice tone="warning" title={draft.failedTitle} action={<Button onClick={retryCatalog}>{draft.retry}</Button>}>
          {draft.failed}
        </Notice>
      </div>
    )

  if (redirect || status !== "ready" || catalog.status !== "ready")
    return (
      <div className="screen">
        <p role="status">{redirect ? draft.redirecting : draft.loading}</p>
      </div>
    )

  return (
    <DraftBoard
      key={state.config.draftSeed}
      state={state}
      legal={legal}
      catalog={catalog.catalog}
      dispatch={dispatch}
    />
  )
}
