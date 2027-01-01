import { readFileSync } from "node:fs"
import type { Catalog, Mode } from "@moonrise/engine"
import { expect, type Page, test } from "@playwright/test"
import { bots, configFor, playRun } from "../packages/engine/balance/bots.ts"
import { type PlayedRun, randomRun } from "../packages/engine/test/random-run.ts"

const RUN_KEY = "moonrise.v1.run"
const HISTORY_KEY = "moonrise.v1.history"
const DAY_MS = 24 * 60 * 60 * 1000
const catalogFile = /\/assets\/sample-[^/]*\.json$/

interface Saved {
  savedAt: number
  config: { mode: string; draftSeed: string; seasonSeed: string; engineVersion: string; catalogVersion: string }
  actions: { t: string }[]
  name: string
  watched: number
}

const mode = (page: Page, name: "Normal" | "Sulit" | "Latihan") =>
  page.getByRole("button", { name: new RegExp(`^${name}`) })
const resume = (page: Page) => page.getByRole("button", { name: "Lanjutkan" })

async function open(page: Page, hash = "") {
  await page.goto(`/${hash}`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function capture(page: Page, name: string, fullPage = true) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    fullPage,
    animations: "disabled",
  })
}

const readRun = (page: Page): Promise<Saved | null> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)

async function seed(page: Page, key: string, value: unknown) {
  await page.evaluate(([name, text]) => localStorage.setItem(name, text), [key, JSON.stringify(value)] as const)
}

/** A run made by the app itself, so its seeds and versions are the real ones; the test then changes what it needs. */
async function seedRun(page: Page, change: (run: Saved) => Saved) {
  await open(page)
  await mode(page, "Normal").click()
  await expect(page).toHaveURL(/#\/draft$/)
  const run = await readRun(page)
  if (!run) throw new Error("the app did not store a run")
  const seeded = change(run)
  await seed(page, RUN_KEY, seeded)
  await open(page)
  await page.reload()
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  return seeded
}

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)
const finished = (mode: Mode): PlayedRun => randomRun(mode, `home-${mode}`, catalog)
const stages = ({ actions }: Pick<PlayedRun, "actions">) => actions.filter(({ t }) => t === "play").length

/** Opens home on a device that holds a run made by the real engine, as it is after the tab was closed. */
async function openWithRun(page: Page, { config, actions }: Pick<PlayedRun, "config" | "actions">, watched: number) {
  await open(page)
  await seed(page, RUN_KEY, { v: 1, savedAt: Date.now(), config, actions, name: "Tari", watched })
  await page.reload()
  await expect(mode(page, "Normal")).toBeEnabled()
}

const readHistory = (page: Page): Promise<{ config: { draftSeed: string } }[]> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), HISTORY_KEY)

const noSidewaysScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

test("a fresh profile reaches the draft in one tap and stores a new run", async ({ page }) => {
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(error.message))
  await open(page)
  await expect(page.getByText("Data contoh", { exact: true })).toBeVisible()
  await expect(page.getByRole("img", { name: /^Musim terbaik: 0 menang, 0 kalah, 16/ })).toBeVisible()
  await expect(resume(page)).toHaveCount(0)
  await expect(mode(page, "Normal")).toBeEnabled()
  await noSidewaysScroll(page)
  await capture(page, "home-fresh")
  await capture(page, "home-fresh-fold", false)

  await mode(page, "Normal").click()

  await expect(page).toHaveURL(/#\/draft$/)
  const run = await readRun(page)
  expect(run).toMatchObject({ config: { mode: "normal" }, actions: [], name: "Kamu", watched: 0 })
  expect(problems).toEqual([])
})

test("Latihan opens the practice route", async ({ page }) => {
  await open(page)
  await mode(page, "Latihan").click()
  await expect(page).toHaveURL(/#\/latihan$/)
})

test("with a saved run the resume card is the first control and a new mode asks first", async ({ page }) => {
  const saved = await seedRun(page, (run) => ({ ...run, savedAt: run.savedAt - 2 * DAY_MS }))
  await expect(resume(page)).toBeEnabled()
  const first = page.getByRole("main").locator("a, button, input").first()
  await expect(first).toHaveText("Lanjutkan")
  await expect(page.getByText("Disimpan 2 hari lalu.")).toBeVisible()
  await noSidewaysScroll(page)
  await capture(page, "home-resume")

  await mode(page, "Sulit").click()
  const sheet = page.getByRole("dialog", { name: "Ganti musim tersimpan?" })
  await expect(sheet).toBeVisible()
  await capture(page, "home-confirm", false)
  await sheet.getByRole("button", { name: "Batal" }).click()
  await expect(sheet).toBeHidden()
  expect(await readRun(page)).toEqual(saved)

  await resume(page).click()
  await expect(page).toHaveURL(/#\/draft$/)
  expect(await readRun(page)).toEqual(saved)

  await open(page)
  await mode(page, "Sulit").click()
  await page.getByRole("button", { name: "Hapus, mulai Sulit" }).click()
  await expect(page).toHaveURL(/#\/draft$/)
  const replaced = await readRun(page)
  expect(replaced?.config.mode).toBe("hard")
  expect(replaced?.config.draftSeed).not.toBe(saved.config.draftSeed)
})

test("an expired save says why and home still works", async ({ page }) => {
  await seedRun(page, (run) => ({ ...run, savedAt: run.savedAt - 8 * DAY_MS }))
  await expect(page.getByRole("alert")).toContainText("Musim tersimpan sudah kedaluwarsa")
  await expect(resume(page)).toHaveCount(0)
  await capture(page, "home-expired")

  await mode(page, "Normal").click()
  await expect(page).toHaveURL(/#\/draft$/)
})

test("a save from another catalog version cannot be resumed and home still works", async ({ page }) => {
  await seedRun(page, (run) => ({ ...run, config: { ...run.config, catalogVersion: "00000000" } }))
  await expect(page.getByRole("status").or(page.getByRole("alert"))).toContainText(
    "Musim tersimpan tidak bisa dilanjutkan",
  )
  await expect(resume(page)).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Pakai tim ini di Latihan" })).toHaveCount(0)
  await capture(page, "home-mismatch")

  await mode(page, "Normal").click()
  await page.getByRole("button", { name: "Hapus, mulai Normal" }).click()
  await expect(page).toHaveURL(/#\/draft$/)
  expect((await readRun(page))?.config.catalogVersion).not.toBe("00000000")
})

test("a complete team from another catalog version can go on in Practice", async ({ page }) => {
  const { config, actions, state } = finished("normal")
  await openWithRun(page, { config: { ...config, catalogVersion: "00000000" }, actions }, 3)
  await expect(page.getByRole("alert")).toContainText("mainkan lagi tim yang sama di Latihan")
  await expect(resume(page)).toHaveCount(0)
  await noSidewaysScroll(page)
  await capture(page, "home-mismatch-team")

  await page.getByRole("button", { name: "Pakai tim ini di Latihan" }).click()

  await expect(page).toHaveURL(/#\/latihan$/)
  const run = await readRun(page)
  expect(run).toMatchObject({ config: { mode: "practice", catalogVersion: config.catalogVersion }, name: "Tari" })
  expect(run?.actions.filter(({ t }) => t !== "league")).toEqual([
    ...Object.entries(state.slots).map(([slot, playerId]) => ({ t: "set", slot, playerId })),
    { t: "setCoach", coachId: state.coachId },
  ])
  await open(page)
  await expect(resume(page)).toBeEnabled()
})

test("a save with an impossible action is explained and does not crash home", async ({ page }) => {
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(error.message))
  const { config, actions } = finished("normal")
  await openWithRun(page, { config, actions: [...actions, { t: "play" }] }, 0)
  await expect(page.getByRole("alert")).toContainText("Musim tersimpan tidak bisa dilanjutkan")
  await expect(resume(page)).toHaveCount(0)
  expect(problems).toEqual([])
})

test("the resume card says how far the season really is", async ({ page }) => {
  const at = (until: (state: PlayedRun["state"]) => boolean) =>
    playRun(configFor("normal", "home-resume", catalog), catalog, bots.clue, { until })
  const cases = [
    [at(({ phase }) => phase === "pick"), 0, "Tim belum lengkap."],
    [at(({ phase }) => phase === "ready"), 0, "Tim siap, liga belum dimulai."],
    [at(({ stage }) => stage === "w1"), 0, "Pekan 1 siap dimainkan."],
    [at(({ stage }) => stage === "w2"), 0, "Siaran pekan 1 belum selesai ditonton."],
    [at(({ stage }) => stage === "w3"), 2, "Sudah ditonton 2 tahap."],
  ] as const
  for (const [run, watched, text] of cases) {
    await openWithRun(page, run, watched)
    await expect(page.locator(".resume__progress")).toContainText(`${text} Disimpan hari ini.`)
  }
})

test("a finished season stays hidden behind the resume card until its last stage was shown", async ({ page }) => {
  const run = finished("normal")
  const me = run.state.table.find(({ teamId }) => teamId === "me")
  const best = page.getByRole("img", { name: new RegExp(`^Musim terbaik: ${me?.won} menang, ${me?.lost} kalah`) })

  await openWithRun(page, run, stages(run) - 1)
  await expect(resume(page)).toBeEnabled()
  await expect.poll(() => readHistory(page)).toMatchObject([{ config: run.config, name: "Tari" }])
  await expect(page.getByRole("img", { name: /^Musim terbaik: 0 menang, 0 kalah/ })).toBeVisible()
  await expect(best).toHaveCount(0)

  await openWithRun(page, run, stages(run))
  await expect(resume(page)).toHaveCount(0)
  await expect(best).toBeVisible()
  await expect(page.getByRole("alert")).toHaveCount(0)
  expect(await readHistory(page)).toHaveLength(1)
  await capture(page, "home-over")

  await mode(page, "Sulit").click()
  await expect(page).toHaveURL(/#\/draft$/)
  expect(await readRun(page)).toMatchObject({ config: { mode: "hard" }, name: "Tari" })
})

test("a finished Practice season is hidden once it was shown and never reaches the history", async ({ page }) => {
  const run = finished("practice")
  await openWithRun(page, run, stages(run) - 1)
  await expect(resume(page)).toBeEnabled()

  await openWithRun(page, run, stages(run))
  await expect(resume(page)).toHaveCount(0)
  await mode(page, "Latihan").click()
  await expect(page).toHaveURL(/#\/latihan$/)
  expect(await readHistory(page)).toEqual([])
})

test("a broken save is reported and can be dismissed", async ({ page }) => {
  await open(page)
  await page.evaluate((key) => localStorage.setItem(key, "{"), RUN_KEY)
  await page.reload()
  const notice = page.getByRole("alert")
  await expect(notice).toContainText("Musim tersimpan rusak")
  await notice.getByRole("button", { name: "Tutup" }).click()
  await expect(notice).toHaveCount(0)
})

test("the moon row shows the best saved season", async ({ page }) => {
  await open(page)
  const entry = (seedText: string, place: number, won: number) => ({
    v: 1,
    finishedAt: Date.now() - place * DAY_MS,
    config: { mode: "normal", draftSeed: seedText, seasonSeed: seedText, engineVersion: "1", catalogVersion: "1" },
    actions: [],
    name: "a",
    summary: {
      mode: "normal",
      kind: "sample",
      season: "a",
      place: [place, place],
      eventPlace: null,
      won,
      lost: 14 - won,
      ovr10: 800,
      mvp: null,
      roster: [],
      moons: Array.from({ length: 14 }, (_, match) => match < won),
      digest: "0",
    },
  })
  await seed(page, HISTORY_KEY, [entry("one", 4, 13), entry("two", 2, 9)])
  await page.reload()

  await expect(page.getByRole("img", { name: /^Musim terbaik: 9 menang, 5 kalah, 0/ })).toBeVisible()
  await expect(page.getByText("Peringkat 2 liga (akhir) \u00b7 9 menang, 5 kalah \u00b7 Normal")).toBeVisible()
  await capture(page, "home-best")
})

test("a failed catalog request offers a retry", async ({ page }) => {
  await page.route(catalogFile, (route) => route.abort())
  await open(page)
  await expect(page.getByRole("alert")).toContainText("Data pemain gagal dimuat")
  await expect(mode(page, "Normal")).toBeDisabled()
  await capture(page, "home-failed")

  await page.unroute(catalogFile)
  await page.getByRole("button", { name: "Coba lagi" }).click()

  await expect(mode(page, "Normal")).toBeEnabled()
  await expect(page.getByRole("alert")).toHaveCount(0)
})

test("the keyboard alone names the player and starts a run", async ({ page }) => {
  await open(page)
  await expect(mode(page, "Normal")).toBeEnabled()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("textbox", { name: "Namamu" })).toBeFocused()
  await page.keyboard.type("Penguji dengan nama panjang")
  await page.keyboard.press("Tab")
  await expect(mode(page, "Normal")).toBeFocused()
  await capture(page, "home-focus", false)
  await page.keyboard.press("Enter")

  await expect(page).toHaveURL(/#\/draft$/)
  expect((await readRun(page))?.name).toBe("Penguji dengan n")

  await open(page)
  await page.keyboard.press("Tab")
  await expect(resume(page)).toBeFocused()
  await mode(page, "Latihan").focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(mode(page, "Latihan")).toBeFocused()
})

test("the rules and the about page are reachable and fit the width", async ({ page }) => {
  await open(page)
  await page.getByRole("link", { name: "Cara main" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Cara main" })).toBeVisible()
  const topic = (title: string) => page.getByRole("heading", { level: 2, name: title }).locator("..")
  await expect(topic("Alur satu musim").locator("ol > li")).toHaveCount(5)
  await expect(topic("Tiga mode").locator("strong")).toHaveText(["Normal:", "Sulit:", "Latihan:"])
  await noSidewaysScroll(page)
  await capture(page, "how")

  await page.getByRole("link", { name: "Beranda" }).click()
  await page.getByRole("link", { name: "Tentang" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Tentang" })).toBeVisible()
  await expect(page.getByText("Lisensi data: CC0-1.0.")).toBeVisible()
  await expect(page.getByRole("link", { name: "Baca lisensi AGPL-3.0-or-later" })).toHaveAttribute(
    "href",
    "https://www.gnu.org/licenses/agpl-3.0.html",
  )
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Sanggahan",
    "Data pemain dan tim",
    "Lisensi kode",
    "Kode sumber",
  ])
  await expect(page.getByRole("link", { name: "Baca NOTICE.md" })).toHaveAttribute("href", /\/NOTICE\.md$/)
  await noSidewaysScroll(page)
  await capture(page, "about")
})
