import type { Action } from "@moonrise/engine"
import { describe, expect, test } from "vitest"
import { createMemoryStorage, HISTORY_KEY, RUN_KEY, type SaveStorage, SETTINGS_KEY } from "./storage.ts"
import { catalog, config, createDevice, openStore, START, summary } from "./test-kit.ts"

const played: readonly Action[] = [{ t: "start" }, { t: "play" }]
const start = (id: string) => ({ config: config(id), actions: played, name: "Sari" })
const savedRun = (id: string) => JSON.stringify({ v: 1, savedAt: START, ...start(id), watched: 0 })
const entry = (id: string) => ({ v: 1, finishedAt: START, ...start(id), summary })
const seeds = (history: readonly { readonly config: { readonly draftSeed: string } }[]) =>
  history.map((item) => item.config.draftSeed)

const createFlakyStorage = () => {
  const inner = createMemoryStorage()
  const broken = { load: false, save: false }
  const storage: SaveStorage = {
    load: async (key) => {
      if (broken.load) throw new Error("storage is disabled")
      return inner.load(key)
    },
    save: async (key, value) => {
      if (broken.save) throw new Error("quota exceeded")
      return inner.save(key, value)
    },
  }
  return { inner, storage, broken }
}

describe("damaged and newer data", () => {
  test.each([
    ["a truncated run", RUN_KEY, savedRun("a").slice(0, -20), "run-discarded"],
    ["a run without a valid v", RUN_KEY, savedRun("a").replace('"v":1', '"v":0'), "run-discarded"],
    ["a run with an unknown action", RUN_KEY, savedRun("a").replace('"play"', '"win"'), "run-discarded"],
    ["a truncated history", HISTORY_KEY, "[{", "history-discarded"],
    ["truncated settings", SETTINGS_KEY, "{", "settings-discarded"],
  ])("%s is discarded with one notice and can be replaced", async (_label, key, text, notice) => {
    const storage = createMemoryStorage({ [key]: text })
    const store = await openStore(storage)
    expect(store.getSnapshot()).toMatchObject({ run: null, history: [], settings: { speed: 1, highlights: true } })
    expect(store.getSnapshot().notices).toEqual([notice])

    store.begin(start("b"), catalog)
    store.addHistory(summary)
    store.setSettings({ speed: 2, highlights: false })
    await store.flush()
    const reopened = (await openStore(storage)).getSnapshot()
    expect(reopened.run?.config).toEqual(config("b"))
    expect(reopened.history).toEqual([entry("b")])
    expect(reopened.settings).toEqual({ v: 1, speed: 2, highlights: false })
    expect(reopened.notices).toEqual([])
  })

  test("data of a newer version is hidden, never overwritten and reported once", async () => {
    const newer = {
      [RUN_KEY]: '{"v":2,"future":1}',
      [HISTORY_KEY]: '[{"v":2}]',
      [SETTINGS_KEY]: '{"v":2,"speed":8}',
    }
    const storage = createMemoryStorage(newer)
    const store = await openStore(storage)
    expect(store.getSnapshot()).toMatchObject({ run: null, history: [], notices: ["newer-version"] })

    store.begin(start("b"), catalog)
    store.addHistory(summary)
    store.setSettings({ speed: 2, highlights: false })
    await store.flush()
    expect(store.getSnapshot().run?.config).toEqual(config("b"))
    for (const [key, text] of Object.entries(newer)) expect(await storage.load(key)).toBe(text)
  })

  test("newer history does not stop the run from being saved", async () => {
    const storage = createMemoryStorage({ [HISTORY_KEY]: '[{"v":2}]' })
    const store = await openStore(storage)
    store.begin(start("b"), catalog)
    await store.flush()
    expect((await openStore(storage)).getSnapshot().run?.config).toEqual(config("b"))
  })
})

describe("storage that fails", () => {
  test("disabled storage keeps the game in memory with one notice", async () => {
    const { storage, broken } = createFlakyStorage()
    broken.load = true
    broken.save = true
    const store = await openStore(storage)
    expect(store.getSnapshot()).toMatchObject({ ready: true, notices: ["not-saved"] })
    store.begin(start("a"), catalog)
    store.dispatch({ t: "play" }, catalog)
    store.addHistory(summary)
    await store.flush()
    expect(store.getSnapshot().run?.actions).toHaveLength(3)
    expect(store.getSnapshot().history).toHaveLength(1)
    expect(store.getSnapshot().notices).toEqual(["not-saved"])
  })

  test("a season that could not be read at the start is never overwritten", async () => {
    const { inner, storage, broken } = createFlakyStorage()
    await inner.save(RUN_KEY, savedRun("old"))
    broken.load = true
    const store = await openStore(storage)
    broken.load = false
    store.begin(start("new"), catalog)
    await store.flush()
    expect(await inner.load(RUN_KEY)).toBe(savedRun("old"))
    expect(store.getSnapshot().notices).toEqual(["not-saved"])
  })

  test("a full storage shows one notice, and the next write that works saves everything", async () => {
    const { inner, storage, broken } = createFlakyStorage()
    const store = await openStore(storage)
    broken.save = true
    store.begin(start("a"), catalog)
    store.addHistory(summary)
    await store.flush()
    expect(store.getSnapshot().notices).toEqual(["not-saved"])
    expect(await inner.load(RUN_KEY)).toBeNull()

    broken.save = false
    store.dispatch({ t: "play" }, catalog)
    await store.flush()
    expect(store.getSnapshot().notices).toEqual([])
    const reopened = (await openStore(inner)).getSnapshot()
    expect(reopened.run?.actions).toHaveLength(3)
    expect(reopened.history).toEqual([entry("a")])
  })

  test("a dismissed notice stays away until the next failure", async () => {
    const { storage, broken } = createFlakyStorage()
    const store = await openStore(storage)
    broken.save = true
    store.begin(start("a"), catalog)
    await store.flush()
    store.dismissNotice("not-saved")
    expect(store.getSnapshot().notices).toEqual([])
    store.markWatched(1)
    await store.flush()
    expect(store.getSnapshot().notices).toEqual(["not-saved"])
  })
})

describe("a second tab", () => {
  test.each([
    ["that is heard", false],
    ["that is not heard", true],
  ])("a history entry of a tab %s survives the next write of the first", async (_label, deaf) => {
    const device = createDevice()
    const first = await openStore(device.tab({ deaf }))
    await device.inner.save(HISTORY_KEY, JSON.stringify([entry("second")]))
    first.begin(start("first"), catalog)
    first.addHistory(summary)
    await first.flush()
    expect(seeds(first.getSnapshot().history)).toEqual(["draft-first", "draft-second"])
    expect(seeds((await openStore(device.inner)).getSnapshot().history)).toEqual(["draft-first", "draft-second"])
  })

  test("its new history entry appears in the first tab", async () => {
    const device = createDevice()
    const first = await openStore(device.tab())
    const second = await openStore(device.tab())
    second.begin(start("second"), catalog)
    second.addHistory(summary)
    await second.flush()
    await first.flush()
    expect(seeds(first.getSnapshot().history)).toEqual(["draft-second"])
  })

  test.each([
    ["at once", false],
    ["at its next write when it missed the event", true],
  ])("the older tab stops saving %s and says so", async (_label, deaf) => {
    const device = createDevice()
    const older = await openStore(device.tab({ deaf }))
    older.begin(start("older"), catalog)
    await older.flush()
    const newer = await openStore(device.tab({ deaf: true }))
    newer.begin(start("newer"), catalog)
    await newer.flush()

    older.dispatch({ t: "play" }, catalog)
    await older.flush()
    older.addHistory(summary)
    older.begin(start("again"), catalog)
    older.setSettings({ speed: 4, highlights: false })
    await older.flush()

    expect(older.getSnapshot().notices).toEqual(["other-tab"])
    expect(older.getSnapshot().run?.config).toEqual(config("again"))
    expect(older.getSnapshot().history).toEqual([])
    const saved = (await openStore(device.inner)).getSnapshot()
    expect(saved.run?.config).toEqual(config("newer"))
    expect(saved.history).toEqual([])
    expect(saved.settings.speed).toBe(1)
  })

  test("settings of the other tab arrive", async () => {
    const device = createDevice()
    const first = await openStore(device.tab())
    const second = await openStore(device.tab())
    second.setSettings({ speed: 4, highlights: false })
    await second.flush()
    await first.flush()
    expect(first.getSnapshot().settings).toEqual({ v: 1, speed: 4, highlights: false })
  })

  test("settings chosen here are not undone by an older choice that arrives late", async () => {
    const device = createDevice()
    const tab = device.tab()
    const load = async (key: string) => {
      await new Promise((resolve) => setImmediate(resolve))
      return tab.load(key)
    }
    const first = await openStore({ ...tab, load })
    const second = await openStore(device.tab())
    second.setSettings({ speed: 4, highlights: false })
    await second.flush()
    first.setSettings({ speed: 2, highlights: true })
    const speeds: number[] = []
    first.subscribe(() => speeds.push(first.getSnapshot().settings.speed))
    await first.flush()
    expect(speeds.filter((speed) => speed !== 2)).toEqual([])
    expect((await openStore(device.inner)).getSnapshot().settings.speed).toBe(2)
  })

  test("the echo of an own write changes nothing", async () => {
    const inner = createMemoryStorage()
    const listeners: ((key: string) => void)[] = []
    const store = await openStore({
      load: inner.load,
      async save(key, value) {
        await inner.save(key, value)
        for (const listener of listeners) listener(key)
      },
      onExternalChange(listener) {
        listeners.push(listener)
        return () => listeners.splice(listeners.indexOf(listener), 1)
      },
    })
    store.begin(start("a"), catalog)
    store.dispatch({ t: "play" }, catalog)
    await store.flush()
    expect(store.getSnapshot().notices).toEqual([])
  })
})
