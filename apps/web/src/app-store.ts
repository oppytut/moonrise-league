import { createBrowserStorage } from "./store/browser-storage.ts"
import { createRunStore } from "./store/run-store.ts"

const engineNotBound = (): never => {
  throw new Error("the run engine is not bound yet")
}

// Starting a run without actions never calls the engine; run.ts binds the real functions.
export const appStore = createRunStore({
  storage: createBrowserStorage(),
  now: Date.now,
  engine: { reduce: engineNotBound, replay: engineNotBound },
})
