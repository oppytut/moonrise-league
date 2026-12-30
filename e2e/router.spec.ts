import { readFileSync } from "node:fs"
import type { Catalog, RunState } from "@moonrise/engine"
import { expect, type Page, test } from "@playwright/test"
import { PRODUCT_NAME } from "../apps/web/src/brand.ts"
import { home } from "../apps/web/src/copy/id/home.ts"
import { shell } from "../apps/web/src/copy/id/shell.ts"
import { bots, configFor, playRun } from "../packages/engine/balance/bots.ts"

const RUN_KEY = "moonrise.v1.run"
const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)
const rulesCode = /\/assets\/how-[^/]*\.js$/

test("a screen whose code cannot be loaded says so and comes back after a reload", async ({ page }) => {
  await page.goto("/")
  await page.route(rulesCode, (route) => route.abort())
  await page.evaluate(() => {
    location.hash = "/cara-main"
  })
  await expect(page.getByRole("heading", { level: 1, name: shell.failed.title })).toBeVisible()
  await expect(page.getByRole("contentinfo")).toBeVisible()

  await page.unroute(rulesCode)
  await page.getByRole("button", { name: shell.failed.reload }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Cara main" })).toBeVisible()
})

test("the way home works from a screen that cannot be loaded", async ({ page }) => {
  await page.route(rulesCode, (route) => route.abort())
  await page.goto("/#/cara-main")
  await expect(page.getByRole("heading", { level: 1, name: shell.failed.title })).toBeVisible()
  await page.getByRole("link", { name: shell.failed.home }).click()
  await expect(page.getByRole("heading", { level: 1, name: PRODUCT_NAME })).toBeVisible()
})

/** Opens a screen on a device that holds a Practice run in this state. */
async function openPracticeRun(page: Page, hash: string, until: (state: RunState) => boolean) {
  const { config, actions } = playRun(configFor("practice", "router", catalog), catalog, bots.clue, { until })
  const watched = actions.filter(({ t }) => t === "play").length
  const run = JSON.stringify({ v: 1, savedAt: Date.now(), config, actions, name: "Tari", watched })
  await page.goto("/")
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RUN_KEY, run] as const)
  await page.goto(`/${hash}`)
  await page.reload()
}

test("coming back to a screen before its redirect was seen never leaves it empty", async ({ page }) => {
  await openPracticeRun(page, "#/latihan", ({ coachId }) => coachId !== null)
  const start = page.getByRole("button", { name: "Mulai liga" })
  await expect(start).toBeEnabled()

  // The address changes twice before the browser reports the first change, as with a fast press on Back.
  await start.evaluate(async (button: HTMLElement) => {
    button.click()
    for (let turn = 0; turn < 10; turn++) await null
    location.hash = "/latihan"
  })

  await expect(page).toHaveURL(/#\/musim$/)
  await expect(page.getByRole("heading", { level: 1, name: "Pekan 1" })).toBeVisible()
})

test("a redirect lets go of a visitor who has moved on", async ({ page }) => {
  // The season never arrives, so Practice stays mounted behind it with its redirect still listening.
  await page.route(/\/assets\/season-[^/]*\.js$/, () => {})
  await openPracticeRun(page, "#/latihan", ({ phase }) => phase === "between")
  await expect(page).toHaveURL(/#\/musim$/)
  await page.evaluate(() => {
    location.hash = "/tentang"
  })
  await expect(page.getByRole("heading", { level: 1, name: "Tentang" })).toBeVisible()
  await expect(page).toHaveURL(/#\/tentang$/)
})

for (const [screen, hash, until] of [
  ["Practice", "#/latihan", ({ coachId }: RunState) => coachId !== null],
  ["the result", "#/hasil", ({ phase }: RunState) => phase === "done"],
] as const)
  test(`${screen} says when another tab has taken over the saved run`, async ({ page, context }) => {
    await openPracticeRun(page, hash, until)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.getByRole("alert")).toHaveCount(0)

    const second = await context.newPage()
    await second.goto("/")
    await second.getByRole("button", { name: /^Normal/ }).click()
    const replace = second.getByRole("button", { name: "Hapus, mulai Normal" })
    await expect(replace.or(second.getByRole("button", { name: "Putar roda" }))).toBeVisible()
    if (await replace.isVisible()) await replace.click()
    await expect(second).toHaveURL(/#\/draft$/)

    await expect(page.getByRole("alert")).toContainText(home.notices["other-tab"].title)
  })
