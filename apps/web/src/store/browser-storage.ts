import { SAVE_KEYS, type SaveStorage } from "./storage.ts"

type StorageListener = (event: Pick<StorageEvent, "key">) => void

export interface BrowserWindow {
  readonly localStorage: Pick<Storage, "getItem" | "setItem">
  addEventListener(type: "storage", listener: StorageListener): void
  removeEventListener(type: "storage", listener: StorageListener): void
}

export function createBrowserStorage(source: BrowserWindow = window): SaveStorage {
  return {
    // Reading `source.localStorage` throws while storage is disabled; inside an async function that is a rejection.
    load: async (key) => source.localStorage.getItem(key),
    // Nothing may be awaited before `setItem`: the write must be done when `save` returns.
    async save(key, value) {
      source.localStorage.setItem(key, value)
    },
    onExternalChange(listener) {
      // The key is null when another tab cleared the whole storage.
      const onStorage: StorageListener = ({ key }) => {
        for (const changed of key === null ? SAVE_KEYS : [key]) listener(changed)
      }
      source.addEventListener("storage", onStorage)
      return () => source.removeEventListener("storage", onStorage)
    },
  }
}
