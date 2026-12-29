import type { Action } from "@moonrise/engine"
import { describe, expect, test } from "vitest"
import { createRunStore } from "./run-store.ts"
import { createMemoryStorage, HISTORY_KEY, RUN_KEY, type SaveStorage } from "./storage.ts"
import { catalog, config, createClock, createLateStorage, DAY, engine, openStore, START, summary } from "./test-kit.ts"

const played: readonly Action[] = [{ t: "spin" }, { t: "start" }, { t: "play" }, { t: "play" }]
const start = (id: string, actions: readonly Action[] = played) => ({ config: config(id), actions, name: "Sari" })
const savedRun = (id: string, savedAt = START) => JSON.stringify({ v: 1, savedAt, ...start(id), watched: 0 })
const entry = (id: string) => ({ v: 1, finishedAt: START, ...start(id), summary })

const read = async (storage: SaveStorage, key: string): Promise<unknown> =>
  JSON.parse((await storage.load(key)) ?? "null")
const historyIds = (history: readonly { readonly config: { readonly draftSeed: string } }[]) =>
  history.map((item) => item.config.draftSeed.replace("draft-", ""))

describe("saving a run", () => {
  test("a run comes back identical from a port that answers late", async () => {
    const { storage } = createLateStorage()
    const store = await openStore(storage)
    store.begin(start("a"), catalog)
    store.dispatch({ t: "swap", role: "MID" }, catalog)
    store.markWatched(1)
    await store.flush()

    const reopened = await openStore(storage)
    expect(reopened.getSnapshot().run).toEqual({
      v: 1,
      savedAt: START,
      config: config("a"),
      actions: [...played, { t: "swap", role: "MID" }],
      name: "Sari",
      watched: 1,
    })
    expect(reopened.runState(catalog)).toEqual(store.runState(catalog))
    expect(reopened.getSnapshot().notices).toEqual([])
  })

  test("three quick changes are visible at once and reach a late port in order, one at a time", async () => {
    const late = createLateStorage()
    const store = await openStore(late.storage)
    store.begin(start("a", []), catalog)
    store.dispatch({ t: "spin" }, catalog)
    store.dispatch({ t: "reroll" }, catalog)
    expect(store.getSnapshot().run?.actions).toHaveLength(2)

    await store.flush()
    expect(late.arrived.map(({ value }) => JSON.parse(value).actions.length)).toEqual([0, 1, 2])
    expect(late.mostActive()).toBe(1)
    expect(await read(late.storage, RUN_KEY)).toMatchObject({ actions: [{ t: "spin" }, { t: "reroll" }] })
  })

  test("only the documented members are stored", async () => {
    const storage = createMemoryStorage()
    const store = await openStore(storage)
    store.begin(start("a"), catalog)
    store.addHistory(summary)
    await store.flush()
    expect(await read(storage, RUN_KEY)).toEqual(JSON.parse(savedRun("a")))
    expect(await read(storage, HISTORY_KEY)).toEqual([entry("a")])
  })

  test("an illegal action throws and leaves memory and save untouched", async () => {
    const storage = createMemoryStorage()
    const store = await openStore(storage)
    store.begin(start("a"), catalog)
    const before = store.getSnapshot()
    expect(() => store.dispatch({ t: "undo" }, catalog)).toThrow(expect.objectContaining({ code: "ILLEGAL_ACTION" }))
    await store.flush()
    expect(store.getSnapshot()).toBe(before)
    expect(await read(storage, RUN_KEY)).toEqual(before.run)
  })

  test("a run that cannot be replayed never replaces the current one", async () => {
    const store = await openStore(createMemoryStorage())
    store.begin(start("a"), catalog)
    const { run } = store.getSnapshot()
    expect(() => store.begin(start("b", [{ t: "undo" }]), catalog)).toThrow(
      expect.objectContaining({ code: "ILLEGAL_ACTION" }),
    )
    expect(store.getSnapshot().run).toBe(run)
  })

  test("a run of another catalog stays readable while its state throws", async () => {
    const store = await openStore(createMemoryStorage({ [RUN_KEY]: savedRun("a") }))
    expect(() => store.runState({ ...catalog, version: "next" })).toThrow(
      expect.objectContaining({ code: "VERSION_MISMATCH" }),
    )
    expect(store.getSnapshot().run?.actions).toEqual(played)
  })

  test("watched never falls and never passes the number of stages played", async () => {
    const store = await openStore(createMemoryStorage())
    store.begin(start("a"), catalog)
    const watched = [1, 0, Number.NaN, 1.5, 99].map((n) => {
      store.markWatched(n)
      return store.getSnapshot().run?.watched
    })
    expect(watched).toEqual([1, 1, 1, 1, 2])
  })

  test("a change without a run is refused", async () => {
    const store = await openStore(createMemoryStorage())
    expect(() => store.dispatch({ t: "spin" }, catalog)).toThrow(expect.objectContaining({ code: "NO_RUN" }))
  })

  test("a change before the saved season was read is refused, so it cannot replace that season", async () => {
    const { storage } = createLateStorage()
    await storage.save(RUN_KEY, savedRun("saved"))
    const store = createRunStore({ storage, now: () => START, engine })
    expect(() => store.begin(start("a"), catalog)).toThrow(expect.objectContaining({ code: "NOT_READY" }))
    await store.ready
    expect(store.getSnapshot()).toMatchObject({ ready: true, run: { config: config("saved") } })
  })
})

describe("expiry", () => {
  test.each([
    ["exactly 7 days", 7 * DAY, true],
    ["7 days and 1 ms", 7 * DAY + 1, false],
  ])("a run aged %s", async (_label, age, resumable) => {
    const storage = createMemoryStorage({ [RUN_KEY]: savedRun("a") })
    const store = await openStore(storage, () => START + age)
    expect(store.getSnapshot().run !== null).toBe(resumable)
    expect(store.getSnapshot().notices).toEqual(resumable ? [] : ["run-expired"])
  })

  test("a new run replaces an expired one and its notice", async () => {
    const storage = createMemoryStorage({ [RUN_KEY]: savedRun("a") })
    const store = await openStore(storage, () => START + 8 * DAY)
    store.begin(start("b"), catalog)
    await store.flush()
    expect(store.getSnapshot().notices).toEqual([])
    expect(await read(storage, RUN_KEY)).toMatchObject({ config: config("b"), savedAt: START + 8 * DAY })
  })
})

describe("history", () => {
  test("the 21st season pushes out the oldest", async () => {
    const storage = createMemoryStorage()
    const clock = createClock()
    const store = await openStore(storage, clock.now)
    for (let i = 1; i <= 21; i++) {
      store.begin(start(String(i)), catalog)
      store.addHistory(summary)
      clock.advance(1)
    }
    await store.flush()
    const expected = Array.from({ length: 20 }, (_, i) => String(21 - i))
    expect(historyIds(store.getSnapshot().history)).toEqual(expected)
    expect(historyIds((await openStore(storage)).getSnapshot().history)).toEqual(expected)
  })

  test("a season finished after the device clock was set back is still the newest", async () => {
    const storage = createMemoryStorage({
      [HISTORY_KEY]: JSON.stringify(Array.from({ length: 20 }, (_, i) => entry(`old${i}`))),
    })
    const store = await openStore(storage, () => START - 30 * DAY)
    store.begin(start("new"), catalog)
    store.addHistory(summary)
    await store.flush()
    expect(historyIds((await openStore(storage)).getSnapshot().history)[0]).toBe("new")
  })

  test("a season filed while the one before is still being written is kept too", async () => {
    const { storage } = createLateStorage()
    const store = await openStore(storage)
    store.begin(start("a"), catalog)
    store.addHistory(summary)
    for (let turn = 0; turn < 14; turn++) {
      await new Promise((resolve) => setImmediate(resolve))
      store.begin(start(`next${turn}`), catalog)
      store.addHistory(summary)
    }
    await store.flush()
    expect((await openStore(storage)).getSnapshot().history).toHaveLength(15)
  })

  test("the same season is added once", async () => {
    const store = await openStore(createMemoryStorage())
    store.begin(start("a"), catalog)
    store.addHistory(summary)
    store.addHistory({ ...summary, won: 0 })
    expect(store.getSnapshot().history).toEqual([entry("a")])
  })

  test("Practice never reaches history", async () => {
    const storage = createMemoryStorage()
    const store = await openStore(storage)
    store.begin({ ...start("a"), config: config("a", "practice") }, catalog)
    store.addHistory({ ...summary, mode: "practice" })
    await store.flush()
    expect(store.getSnapshot().history).toEqual([])
    expect(await storage.load(HISTORY_KEY)).toBeNull()
    expect(await read(storage, RUN_KEY)).toMatchObject({ config: { mode: "practice" } })
  })
})
