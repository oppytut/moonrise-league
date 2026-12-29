import { reduce, replay } from "@moonrise/engine"
import { createBrowserStorage } from "./store/browser-storage.ts"
import { createRunStore } from "./store/run-store.ts"

export const appStore = createRunStore({
  storage: createBrowserStorage(),
  now: Date.now,
  engine: { reduce, replay },
})
