import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { Action } from "@moonrise/engine"
import { expect, test } from "vitest"
import { type BrowserWindow, createBrowserStorage } from "./browser-storage.ts"
import { HISTORY_KEY, RUN_KEY, SAVE_KEYS } from "./storage.ts"
import { catalog, config, openStore, summary } from "./test-kit.ts"

type StorageListener = Parameters<BrowserWindow["addEventListener"]>[1]

const createDevice = () => {
  const items = new Map<string, string>()
  const tabs = new Set<Set<StorageListener>>()
  const notify = (own: Set<StorageListener>, key: string | null) => {
    for (const listeners of tabs) if (listeners !== own) for (const listener of listeners) listener({ key })
  }
  return {
    items,
    tab() {
      const listeners = new Set<StorageListener>()
      tabs.add(listeners)
      const source: BrowserWindow = {
        localStorage: {
          getItem: (key) => items.get(key) ?? null,
          setItem(key, value) {
            items.set(key, value)
            notify(listeners, key)
          },
        },
        addEventListener: (_type, listener) => listeners.add(listener),
        removeEventListener: (_type, listener) => listeners.delete(listener),
      }
      const clear = () => {
        items.clear()
        notify(listeners, null)
      }
      return { source, clear }
    },
  }
}

const actions: readonly Action[] = [{ t: "pick", playerId: "p1", slot: "SUB" }, { t: "start" }, { t: "play" }]

test("a run comes back identical", async () => {
  const device = createDevice()
  const store = await openStore(createBrowserStorage(device.tab().source))
  store.begin({ config: config("a"), actions, name: "Sari" }, catalog)
  await store.flush()
  const { run, notices } = (await openStore(createBrowserStorage(device.tab().source))).getSnapshot()
  expect(run).toMatchObject({ config: config("a"), actions, name: "Sari", watched: 0 })
  expect(notices).toEqual([])
})

test("save has written when it returns", () => {
  const device = createDevice()
  const saving = createBrowserStorage(device.tab().source).save(RUN_KEY, "text")
  expect(device.items.get(RUN_KEY)).toBe("text")
  return saving
})

test("everything is stored before the browser can run its next task", async () => {
  const device = createDevice()
  const store = await openStore(createBrowserStorage(device.tab().source))
  const nextTask = new Promise((resolve) => setImmediate(resolve))
  store.begin({ config: config("a"), actions, name: "Sari" }, catalog)
  store.dispatch({ t: "play" }, catalog)
  store.addHistory(summary)
  await nextTask
  expect(JSON.parse(device.items.get(RUN_KEY) ?? "null").actions).toHaveLength(4)
  expect(JSON.parse(device.items.get(HISTORY_KEY) ?? "null")).toHaveLength(1)
})

test("another tab is heard through the storage event until the listener is removed", () => {
  const device = createDevice()
  const other = device.tab()
  const heard: string[] = []
  const stop = createBrowserStorage(device.tab().source).onExternalChange?.((key) => heard.push(key))
  other.source.localStorage.setItem(RUN_KEY, "text")
  other.clear()
  stop?.()
  other.source.localStorage.setItem(RUN_KEY, "text")
  expect(heard).toEqual([RUN_KEY, ...SAVE_KEYS])
})

test("storage cleared under an open season is filled again by the next change", async () => {
  const device = createDevice()
  const store = await openStore(createBrowserStorage(device.tab().source))
  store.begin({ config: config("a"), actions, name: "Sari" }, catalog)
  store.addHistory(summary)
  await store.flush()
  device.tab().clear()
  await store.flush()
  expect(store.getSnapshot()).toMatchObject({ run: { config: config("a") }, notices: [] })

  store.dispatch({ t: "play" }, catalog)
  store.begin({ config: config("b"), actions, name: "Sari" }, catalog)
  store.addHistory(summary)
  await store.flush()
  expect(JSON.parse(device.items.get(RUN_KEY) ?? "null")).toMatchObject({ config: config("b") })
  expect(JSON.parse(device.items.get(HISTORY_KEY) ?? "null")).toMatchObject([
    { config: config("b") },
    { config: config("a") },
  ])
})

test("disabled storage keeps the game running in memory with one notice", async () => {
  const source: BrowserWindow = {
    get localStorage(): never {
      throw new DOMException("denied", "SecurityError")
    },
    addEventListener() {},
    removeEventListener() {},
  }
  const store = await openStore(createBrowserStorage(source))
  store.begin({ config: config("a"), actions, name: "Sari" }, catalog)
  await store.flush()
  expect(store.getSnapshot().run?.actions).toEqual(actions)
  expect(store.getSnapshot().notices).toEqual(["not-saved"])
})

test("no other source file of the web app names localStorage", () => {
  const src = join(import.meta.dirname, "..")
  const naming = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => readFileSync(join(src, file), "utf8").includes("localStorage"))
    .map((file) => file.replaceAll("\\", "/"))
  expect(naming).toEqual(["store/browser-storage.ts"])
})
