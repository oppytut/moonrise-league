import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, test } from "vitest"
import { createMemoryStorage } from "./storage.ts"
import { catalog, config, openStore } from "./test-kit.ts"
import { useStore } from "./use-store.ts"

const start = { config: config("a"), actions: [{ t: "start" }, { t: "play" }], name: "Sari" } as const

test("a component reads the current snapshot", async () => {
  const store = await openStore(createMemoryStorage())
  const Name = () => useStore(store).run?.name ?? "none"
  expect(renderToStaticMarkup(createElement(Name))).toBe("none")
  store.begin(start, catalog)
  expect(renderToStaticMarkup(createElement(Name))).toBe("Sari")
})

test("references change only with the data they hold", async () => {
  const store = await openStore(createMemoryStorage())
  store.begin(start, catalog)
  await store.flush()
  const before = store.getSnapshot()
  const state = store.runState(catalog)
  expect(store.getSnapshot()).toBe(before)

  store.setSettings({ speed: 2, highlights: true })
  await store.flush()
  const after = store.getSnapshot()
  expect(after).not.toBe(before)
  expect(after.run).toBe(before.run)
  expect(after.history).toBe(before.history)
  expect(after.notices).toBe(before.notices)

  store.markWatched(1)
  expect(store.getSnapshot().run).not.toBe(before.run)
  expect(store.runState(catalog)).toBe(state)
})

test("listeners hear every change until they unsubscribe", async () => {
  const store = await openStore(createMemoryStorage())
  let calls = 0
  const stop = store.subscribe(() => calls++)
  store.begin(start, catalog)
  await store.flush()
  store.markWatched(0)
  expect(calls).toBe(1)
  stop()
  store.markWatched(1)
  expect(calls).toBe(1)
})
