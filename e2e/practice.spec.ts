import { readFileSync } from "node:fs"
import {
  type Action,
  type Catalog,
  legal,
  type PlayerEntry,
  type Role,
  type RunConfig,
  replay,
  type TeamSeason,
} from "@moonrise/engine"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { ui } from "../apps/web/src/copy/id/ui.ts"
import { seasonStrengths } from "../apps/web/src/league-strength.ts"

const RUN_KEY = "moonrise.v1.run"
const HISTORY_KEY = "moonrise.v1.history"

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)

const leagueTeams: readonly TeamSeason[] = catalog.seasons.flatMap((season) =>
  season.teamIds.flatMap((id) => catalog.teams.filter((team) => team.id === id)),
)
const leaguePlayers = leagueTeams.flatMap((team) => team.players)
const seasonOf = (teamId: string) => {
  const season = catalog.seasons.find(({ teamIds }) => teamIds.includes(teamId))
  if (!season) throw new Error(`no season holds ${teamId}`)
  return season
}

const SLOT_NAMES = {
  EXP: "EXP Lane",
  JGL: "Jungler",
  MID: "Mid Lane",
  GOLD: "Gold Lane",
  ROAM: "Roamer",
  SUB: "Cadangan",
} as const
type SlotId = keyof typeof SLOT_NAMES
const SLOT_IDS: readonly SlotId[] = ["EXP", "JGL", "MID", "GOLD", "ROAM", "SUB"]

interface Saved {
  config: { mode: string }
  actions: { t: string; slot?: SlotId; playerId?: string | null; coachId?: string | null; teamId?: string }[]
}

const slotCard = (page: Page, slot: SlotId | "COACH") => page.locator(`.practice-slot[data-slot="${slot}"]`)
const dialog = (page: Page) => page.getByRole("dialog")
const rows = (page: Page) => dialog(page).locator("li:not([hidden]) > .player-row")
const enabledRows = (page: Page) => dialog(page).locator("li:not([hidden]) > .player-row:enabled")
const search = (page: Page) => dialog(page).getByRole("searchbox", { name: "Cari" })
const seasonFilter = (page: Page) => dialog(page).getByRole("combobox", { name: "Musim" })
const roleFilter = (page: Page) => dialog(page).getByRole("combobox", { name: "Peran" })
const startButton = (page: Page) => page.getByRole("button", { name: "Mulai liga", exact: true })
const slotsLeft = (page: Page) => page.getByText(/^Masih perlu \d slot lagi\.$/)

const readRun = (page: Page): Promise<Saved | null> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)

/** The saved team, folded from the `set` actions the screen dispatched. */
async function savedSlots(page: Page): Promise<Partial<Record<SlotId, string | null>>> {
  const slots: Partial<Record<SlotId, string | null>> = {}
  for (const action of (await readRun(page))?.actions ?? []) {
    if (action.t === "set" && action.slot) slots[action.slot] = action.playerId ?? null
  }
  return slots
}

async function openPractice(page: Page) {
  await page.goto("/")
  await page.getByRole("button", { name: /^Latihan/ }).click()
  await expect(page).toHaveURL(/#\/latihan$/)
  await expect(startButton(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function openSlot(page: Page, slot: SlotId | "COACH") {
  await slotCard(page, slot).click()
  await expect(dialog(page)).toBeVisible()
}

async function fillSlot(page: Page, slot: SlotId) {
  await openSlot(page, slot)
  await enabledRows(page).first().click()
  await expect(dialog(page)).toBeHidden()
}

async function capture(page: Page, name: string, fullPage = false) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    fullPage,
    animations: "disabled",
  })
}

const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => {
      const open = document.querySelector("dialog[open] .sheet__body")
      return document.documentElement.scrollWidth <= innerWidth && (!open || open.scrollWidth <= open.clientWidth)
    }),
  ).toBe(true)

/** Every text and attribute value outside icons, where a hidden number could leak. */
const exposedText = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = []
    const plumbing = new Set(["class", "id", "for", "style", "href", "src", "aria-labelledby", "aria-describedby"])
    for (const element of document.querySelectorAll("body, body *")) {
      if (element.closest("svg, script")) continue
      for (const { name, value } of element.attributes) {
        if (!plumbing.has(name) && name !== "popovertarget") found.push(`${name}=${value}`)
      }
      for (const node of element.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) found.push(node.textContent)
      }
    }
    return found
  })

async function expectNothingHidden(page: Page) {
  const texts = (await exposedText(page)).map((text) =>
    // The rule texts of the coach skills name numbers that belong to the rules, not to anyone in the catalog.
    text.replace("78 ke bawah", "").replace("pekan 1\u20133", ""),
  )
  const leaks = texts.filter((text) =>
    // Ratings and prices, a team record, or an OVR with its decimal (penalties and bonuses stay below 10).
    /(?<![\d.,])([4-9]\d)(?![\d])|Harga|\d+\s*[-\u2013]\s*\d+|\d+ (menang|kalah)/.test(text),
  )
  expect(leaks).toEqual([])
  const ratings = await page.locator(".rating").allTextContents()
  expect(ratings.filter((text) => !text.startsWith("??"))).toEqual([])
}

/** A person with league entries in two seasons. */
function twoEntries(): readonly [PlayerEntry, PlayerEntry] {
  for (const first of leaguePlayers) {
    const second = leaguePlayers.find(
      (other) => other.personId === first.personId && seasonOf(other.teamId).id !== seasonOf(first.teamId).id,
    )
    if (second) return [first, second]
  }
  throw new Error("the catalog has no person with two seasons")
}

const rowOf = (page: Page, player: PlayerEntry): Locator => {
  const team = leagueTeams.find(({ id }) => id === player.teamId)
  const season = seasonOf(player.teamId)
  return rows(page)
    .filter({ has: page.locator(".player-row__name", { hasText: player.name }) })
    .filter({ hasText: `${team?.name} \u00b7 Musim ${season.number}` })
}

let problems: string[] = []
test.beforeEach(({ page }) => {
  problems = []
  page.on("pageerror", (error) => problems.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text())
  })
})
test.afterEach(() => expect(problems).toEqual([]))

test("builds a full team with a coach and starts the league", async ({ page }) => {
  await openPractice(page)
  await expect(page.getByText("Data contoh", { exact: true })).toBeVisible()
  await expect(page.getByText("Hasil latihan tidak dicatat di riwayat.")).toBeVisible()
  await expect(slotsLeft(page)).toHaveText("Masih perlu 6 slot lagi.")
  await expect(startButton(page)).toBeDisabled()
  await noSidewaysScroll(page)
  await capture(page, "empty")

  await openSlot(page, "EXP")
  await expect(dialog(page).getByRole("heading")).toHaveText("Pilih EXP Lane")
  await noSidewaysScroll(page)
  await capture(page, "picker")
  await dialog(page).getByRole("button", { name: "Tutup" }).click()

  for (const [index, slot] of SLOT_IDS.entries()) {
    await fillSlot(page, slot)
    const left = SLOT_IDS.length - index - 1
    if (left > 0) await expect(slotsLeft(page)).toHaveText(`Masih perlu ${left} slot lagi.`)
    else await expect(slotsLeft(page)).toHaveCount(0)
  }
  await expect(startButton(page)).toBeEnabled()

  await openSlot(page, "COACH")
  const coaches = dialog(page).locator(".coach-row")
  await expect(coaches).toHaveCount(leagueTeams.length)
  await expect(coaches.filter({ hasText: "Start Kencang: +1,0 OVR di pekan 1\u20133" }).first()).toBeVisible()
  await expectNothingHidden(page)
  await noSidewaysScroll(page)
  await capture(page, "coach")
  await coaches.first().click()
  await expect(dialog(page)).toBeHidden()
  await expect(slotCard(page, "COACH")).toHaveAttribute("data-filled", "true")

  await expect(page.locator(".rating").first()).toContainText("??")
  await noSidewaysScroll(page)
  await capture(page, "full")
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await capture(page, "full-end")

  await startButton(page).click()
  await expect(page).toHaveURL(/#\/musim$/)
  const run = await readRun(page)
  expect(run?.config.mode).toBe("practice")
  expect(run?.actions.at(-1)).toEqual({ t: "start" })
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBeNull()

  await page.goto("/#/latihan")
  await expect(page).toHaveURL(/#\/musim$/)
})

test("the coach is optional and a filled slot can be changed or emptied", async ({ page }) => {
  await openPractice(page)
  for (const slot of SLOT_IDS) await fillSlot(page, slot)
  await expect(page.getByText("Pelatih boleh kosong.")).toHaveCount(0)
  await expect(startButton(page)).toBeEnabled()

  const before = (await savedSlots(page)).MID
  await openSlot(page, "MID")
  await expect(rows(page).and(page.locator('[aria-pressed="true"]'))).toHaveCount(1)
  await rows(page).and(page.locator('[aria-pressed="false"]:enabled')).first().click()
  expect((await savedSlots(page)).MID).not.toBe(before)

  await openSlot(page, "MID")
  await dialog(page).getByRole("button", { name: "Kosongkan slot" }).click()
  await expect(dialog(page)).toBeHidden()
  expect((await savedSlots(page)).MID).toBeNull()
  await expect(slotsLeft(page)).toHaveText("Masih perlu 1 slot lagi.")
  await expect(startButton(page)).toBeDisabled()

  await openSlot(page, "COACH")
  await expect(dialog(page).getByRole("button", { name: "Tanpa pelatih" })).toHaveCount(0)
  await dialog(page).locator(".coach-row").first().click()
  await openSlot(page, "COACH")
  await dialog(page).getByRole("button", { name: "Tanpa pelatih" }).click()
  await expect(slotCard(page, "COACH")).not.toHaveAttribute("data-filled", "true")
})

test("the same person cannot be picked twice, but another season replaces the entry", async ({ page }) => {
  const [first, second] = twoEntries()
  await openPractice(page)

  await openSlot(page, "EXP")
  await roleFilter(page).selectOption("")
  await search(page).fill(first.name)
  await rowOf(page, first).click()
  expect(await savedSlots(page)).toEqual({ EXP: first.id })

  await openSlot(page, "JGL")
  await roleFilter(page).selectOption("")
  await search(page).fill(first.name)
  await expect(rowOf(page, first)).toBeDisabled()
  await expect(rowOf(page, second)).toBeDisabled()
  await expect(rowOf(page, second)).toContainText("Sudah di timmu: EXP Lane")
  await capture(page, "same-person")
  await dialog(page).getByRole("button", { name: "Tutup" }).click()
  expect(await savedSlots(page)).toEqual({ EXP: first.id })

  await openSlot(page, "EXP")
  await roleFilter(page).selectOption("")
  await search(page).fill(first.name)
  await expect(rowOf(page, second)).toBeEnabled()
  await rowOf(page, second).click()
  expect(await savedSlots(page)).toEqual({ EXP: second.id })
})

test("search and filters narrow the list and an empty result says how to widen it", async ({ page }) => {
  await openPractice(page)
  await openSlot(page, "MID")

  const covers = (players: readonly PlayerEntry[], role: Role) =>
    players.filter((player) => player.role === role || player.alt.includes(role)).length
  await expect(roleFilter(page)).toHaveValue("MID")
  await expect(rows(page)).toHaveCount(covers(leaguePlayers, "MID"))
  const count = dialog(page).getByRole("status")
  await expect(count).toHaveText(`${covers(leaguePlayers, "MID")} pemain bisa mengisi Mid Lane`)

  const [team] = leagueTeams
  if (!team) throw new Error("the catalog has no league team")
  const season = seasonOf(team.id)
  await seasonFilter(page).selectOption(season.id)
  const inSeason = leaguePlayers.filter((player) => seasonOf(player.teamId).id === season.id)
  await expect(rows(page)).toHaveCount(covers(inSeason, "MID"))

  await roleFilter(page).selectOption("")
  await seasonFilter(page).selectOption("")
  await expect(rows(page)).toHaveCount(leaguePlayers.length)
  await expect(count).toHaveText(`${leaguePlayers.length} pemain`)

  await search(page).fill(`${team.name.toUpperCase()} musim ${season.number}`)
  await expect(rows(page)).toHaveCount(team.players.length)
  await search(page).fill(`${team.name.toLowerCase().replace(/a/g, "\u00e1")} MUSIM ${season.number}`)
  await expect(rows(page)).toHaveCount(team.players.length)

  await search(page).fill("zzzzqq")
  await expect(rows(page)).toHaveCount(0)
  await expect(dialog(page).getByRole("status")).toHaveText("Tidak ada yang cocok.")
  await expect(dialog(page)).toContainText("Hapus kata pencarian, atau pilih Semua musim dan Semua peran.")
  await noSidewaysScroll(page)
  await capture(page, "no-result")

  await dialog(page).getByRole("button", { name: "Longgarkan filter" }).click()
  await expect(search(page)).toHaveValue("")
  await expect(rows(page)).toHaveCount(leaguePlayers.length)

  await dialog(page).getByRole("button", { name: "Tutup" }).click()
  await openSlot(page, "SUB")
  await expect(roleFilter(page)).toHaveValue("")
  await expect(rows(page)).toHaveCount(leaguePlayers.length)

  const body = dialog(page).locator(".sheet__body")
  await body.evaluate((node) => node.scrollTo(0, node.scrollHeight))
  await dialog(page).getByRole("button", { name: "Tutup" }).click()
  await expect(slotCard(page, "SUB")).toBeFocused()
  await openSlot(page, "COACH")
  expect(await body.evaluate((node) => node.scrollTop)).toBe(0)
})

test("search answers within 100 ms on the shipped catalog", async ({ page }) => {
  await openPractice(page)
  await openSlot(page, "SUB")
  await expect(rows(page)).toHaveCount(leaguePlayers.length)
  const [team] = leagueTeams
  if (!team) throw new Error("the catalog has no league team")
  const name = leaguePlayers[0]?.name ?? ""
  // Every query gives another list than the one before it, so each one changes the DOM.
  const queries = [name, "", "musim 2", team.short, "zzzzqq", ""]

  // From the input event to the first frame after the list changed; clearing renders every row again.
  const timings = await page.evaluate(async (values) => {
    const input = document.querySelector<HTMLInputElement>('dialog input[type="search"]')
    const body = document.querySelector("dialog .sheet__body")
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    if (!input || !body || !setValue) throw new Error("the picker is not open")
    const answer = (value: string) =>
      new Promise<number>((resolve) => {
        const started = performance.now()
        const observer = new MutationObserver(() => {
          observer.disconnect()
          requestAnimationFrame(() => setTimeout(() => resolve(performance.now() - started)))
        })
        observer.observe(body, { childList: true, subtree: true, characterData: true })
        setValue.call(input, value)
        input.dispatchEvent(new Event("input", { bubbles: true }))
      })
    const results: number[][] = values.map(() => [])
    for (let round = 0; round < 5; round++) {
      for (const [index, value] of values.entries()) results[index]?.push(await answer(value))
    }
    return results
  }, queries)

  // The median of five rounds per query: a slow query still fails, one stall of a busy machine does not.
  const middle = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
  const medians = timings.map(middle)
  const [slowest, single] = [Math.max(...medians), Math.max(...timings.flat())]
  console.log(
    `[search ${test.info().project.name}] players=${leaguePlayers.length} inputs=${timings.flat().length} slowest query (median)=${slowest.toFixed(1)}ms slowest single input=${single.toFixed(1)}ms`,
  )
  expect(slowest).toBeLessThan(100)
})

test("a reload keeps the team, the coach and the league choice", async ({ page }) => {
  await openPractice(page)
  await fillSlot(page, "EXP")
  await fillSlot(page, "SUB")
  await openSlot(page, "COACH")
  await dialog(page).locator(".coach-row").first().click()

  const league = page.getByRole("group", { name: "Musim liga" })
  const team = page.getByRole("combobox", { name: "Tim yang digantikan timmu" })
  await expect(page.getByText("Awalnya tim ini dipilih acak. Kamu boleh ganti.")).toBeVisible()
  const [oldest] = [...catalog.seasons].sort((a, b) => a.number - b.number)
  if (!oldest) throw new Error("the catalog has no season")
  await league.getByRole("button", { name: `Musim ${oldest.number}` }).click()
  const proposed = await team.inputValue()
  expect(oldest.teamIds).toContain(proposed)
  const other = oldest.teamIds.find((id) => id !== proposed) ?? ""
  await team.selectOption(other)

  const before = await readRun(page)
  const names = await page.locator(".practice-slot__name").allTextContents()
  await page.reload()
  await expect(slotsLeft(page)).toHaveText("Masih perlu 4 slot lagi.")
  await expect(page.locator(".practice-slot__name")).toHaveText(names)
  await expect(league.getByRole("button", { name: `Musim ${oldest.number}` })).toHaveAttribute("aria-pressed", "true")
  await expect(team).toHaveValue(other)
  expect(await readRun(page)).toEqual(before)

  await league.getByRole("button", { name: `Musim ${oldest.number}` }).click()
  expect(await readRun(page)).toEqual(before)
  await noSidewaysScroll(page)
  await capture(page, "league")
})

test("no rating, price, record or OVR is anywhere in the DOM before the season starts", async ({ page }) => {
  await openPractice(page)
  for (const slot of SLOT_IDS) await fillSlot(page, slot)
  // An off-role player, so the breakdown has a penalty to explain.
  await openSlot(page, "EXP")
  await roleFilter(page).selectOption("JGL")
  await enabledRows(page).first().click()

  await expectNothingHidden(page)
  await page.getByRole("button", { name: /^OVR/ }).click()
  await expect(page.getByRole("dialog", { name: /OVR/ })).toContainText("OVR masih \u201c??\u201d")
  await capture(page, "ovr")
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: /^Penalti/ }).click()
  const penaltyDialog = page.getByRole("dialog", { name: /^Penalti/ })
  await expect(penaltyDialog).toContainText("Dihitung dalam OVR")
  await page.keyboard.press("Escape")
  await expect(penaltyDialog).toBeHidden()

  await openSlot(page, "SUB")
  await expect(rows(page)).toHaveCount(leaguePlayers.length)
  await expectNothingHidden(page)
})

test("the keyboard alone fills a slot and gets the focus back", async ({ page }) => {
  await openPractice(page)
  const card = slotCard(page, "EXP")
  for (let presses = 0; presses < 20 && !(await card.evaluate((node) => node === document.activeElement)); presses++) {
    await page.keyboard.press("Tab")
  }
  await expect(card).toBeFocused()
  await capture(page, "focus")
  await page.keyboard.press("Enter")
  await expect(dialog(page)).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(dialog(page)).toBeHidden()
  await expect(card).toBeFocused()
  await page.keyboard.press("Enter")

  const field = search(page)
  for (let presses = 0; presses < 5 && !(await field.evaluate((node) => node === document.activeElement)); presses++) {
    await page.keyboard.press("Tab")
  }
  await expect(field).toBeFocused()
  const player = leaguePlayers.find(({ role }) => role === "EXP")
  if (!player) throw new Error("the catalog has no EXP player")
  await page.keyboard.type(player.name)
  await expect(rows(page).filter({ hasNotText: player.name })).toHaveCount(0)
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  await expect(enabledRows(page).first()).toBeFocused()
  await capture(page, "focus-picker")
  await page.keyboard.press("Enter")

  await expect(dialog(page)).toBeHidden()
  await expect(card).toBeFocused()
  await expect(card).toContainText(player.name)
})

test("enlarged text never scrolls sideways", async ({ page }) => {
  await openPractice(page)
  await fillSlot(page, "EXP")
  await openSlot(page, "COACH")
  await dialog(page).locator(".coach-row").first().click()
  await page.addStyleTag({ content: "html { font-size: 200% }" })
  await noSidewaysScroll(page)
  const card = slotCard(page, "EXP")
  const nameLines = await card
    .locator(".practice-slot__name")
    .evaluate((node) => Math.round(node.clientHeight / Number.parseFloat(getComputedStyle(node).lineHeight)))
  expect(nameLines).toBe(1)
  const main = await card.locator(".practice-slot__main").boundingBox()
  const stat = await card.locator(".practice-slot__stat").boundingBox()
  expect(stat?.y ?? 0).toBeGreaterThanOrEqual((main?.y ?? 0) + (main?.height ?? 0) - 1)
  await card.scrollIntoViewIfNeeded()
  await capture(page, "text200")

  await openSlot(page, "JGL")
  await noSidewaysScroll(page)
  await expect(enabledRows(page).first()).toBeVisible()
  await capture(page, "text200-picker")
})

test("sends a run of another mode to its screen and offers Practice when there is no run", async ({ page }) => {
  await page.goto("/#/latihan")
  await expect(page.getByText("Belum ada tim latihan yang sedang disusun.")).toBeVisible()
  await capture(page, "none")
  await page.getByRole("button", { name: "Mulai Latihan" }).click()
  await expect(startButton(page)).toBeVisible()
  expect((await readRun(page))?.config.mode).toBe("practice")

  await page.getByRole("link", { name: "Beranda" }).click()
  await page.getByRole("button", { name: /^Normal/ }).click()
  await page.getByRole("button", { name: "Hapus, mulai Normal" }).click()
  await expect(page).toHaveURL(/#\/draft$/)
  await page.goto("/#/latihan")
  await expect(page).toHaveURL(/#\/draft$/)
})

test("a finished run offers a new one and an unreadable run goes home", async ({ page }) => {
  await openPractice(page)
  for (const slot of SLOT_IDS) await fillSlot(page, slot)
  await startButton(page).click()
  await expect(page).toHaveURL(/#\/musim$/)

  const run = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)
  const actions: Action[] = [...run.actions]
  while (legal(replay(run.config, actions, catalog), catalog).actions.includes("play")) actions.push({ t: "play" })
  const watched = actions.filter(({ t }) => t === "play").length
  const save = async (value: unknown) => {
    await page.goto("/")
    await page.evaluate(([key, text]) => localStorage.setItem(key, text), [RUN_KEY, JSON.stringify(value)] as const)
    await page.goto("/#/latihan")
    await page.reload()
  }

  await save({ ...run, actions, watched })
  await expect(page.getByRole("button", { name: "Mulai Latihan" })).toBeVisible()

  await save({ ...run, config: { ...run.config, catalogVersion: "00000000" } })
  await expect(page).not.toHaveURL(/#\/latihan$/)
  await expect(page.getByRole("button", { name: /^Latihan/ })).toBeVisible()
})

test("a failed catalog request offers a retry", async ({ page }) => {
  const catalogFile = /\/assets\/sample-[^/]*\.json$/
  await openPractice(page)
  await page.route(catalogFile, (route) => route.abort())
  await page.reload()
  await expect(page.getByRole("alert")).toContainText("Data pemain gagal dimuat")
  await page.unroute(catalogFile)
  await page.getByRole("button", { name: "Coba lagi" }).click()
  await expect(startButton(page)).toBeVisible()
  // The aborted request is this test's own doing.
  problems = problems.filter((text) => !text.includes("ERR_FAILED"))
})

test("the league section explains how heavy the chosen season is", async ({ page }) => {
  await openPractice(page)
  const strengths = seasonStrengths(catalog)
  const box = page.getByTestId("practice-season-strength")
  const saved = await page.evaluate<{ config: RunConfig; actions: Action[] } | null, string>(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
    RUN_KEY,
  )
  if (!saved) throw new Error("practice did not save a run")
  const state = replay(saved.config, saved.actions, catalog)
  const currentStrength = strengths[state.seasonId] ?? "typical"
  await expect(box).toContainText(ui.seasonStrength.sentence[currentStrength])

  const candidates = catalog.seasons.filter(({ id }) => id !== state.seasonId)
  const other = candidates.find(({ id }) => (strengths[id] ?? "typical") !== currentStrength) ?? candidates[0]
  if (!other) throw new Error("the catalog has only one season")
  await page
    .getByRole("group", { name: "Musim liga" })
    .getByRole("button", { name: `Musim ${other.number}` })
    .click()
  await expect(box).toContainText(ui.seasonStrength.sentence[strengths[other.id] ?? "typical"])
  await expectNothingHidden(page)
  await noSidewaysScroll(page)
})
