import { useSyncExternalStore } from "react"
import type { RunStore, StoreSnapshot } from "./contract.ts"

export const useStore = (store: RunStore): StoreSnapshot =>
  useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
