import { readFileSync } from "node:fs"
import {
  type Action,
  type Catalog,
  createRun,
  digest,
  ENGINE_VERSION,
  findPlayer,
  findTeam,
  legal,
  type Mode,
  PLAYOFF_TEAMS,
  type RunConfig,
  type RunState,
  reduce,
  replay,
} from "@moonrise/engine"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { draft as copy } from "../apps/web/src/copy/id/draft.ts"
import { ui } from "../apps/web/src/copy/id/ui.ts"
import { seasonStrengths } from "../apps/web/src/league-strength.ts"

const RUN_KEY = "moonrise.v1.run"
const SLOT_COUNT = 6

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)

const spinButton = (page: Page) => page.getByRole("button", { name: /^Putar (roda|pelatih)$/ })
const stopButton = (page: Page) => page.getByRole("button", { name: "Hentikan" })
const rerollButton = (page: Page) => page.getByRole("button", { name: /^Putar ulang/ })
const undoButton = (page: Page) => page.getByRole("button", { name: "Batalkan" })
const takeCoach = (page: Page) => page.getByRole("button", { name: "Ambil pelatih" })
const startButton = (page: Page) => page.getByRole("button", { name: "Mulai musim" })
const rows = (page: Page) => page.locator(".draft__list button.player-row")
const openRows = (page: Page) => page.locator(".draft__list button.player-row:enabled")
const teamHeading = (page: Page) => page.locator(".panel__head h2")
const slotDialog = (page: Page) => page.getByRole("dialog", { name: /main di mana\?$/ })

async function capture(page: Page, name: string, animations: "disabled" | "allow" = "disabled") {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: prefix ? `${prefix}-${file}` : test.info().outputPath(file), animations })
}

async function fits(page: Page) {
  const size = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight - innerHeight,
    width: document.documentElement.scrollWidth - innerWidth,
  }))
  expect(size).toEqual({ height: 0, width: 0 })
  await expect(page.locator(".action-bar")).toBeInViewport({ ratio: 1 })
}

async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  for (let presses = 0; presses < 60; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) return
    await page.keyboard.press("Tab")
  }
  throw new Error(`the keyboard never reached ${target}`)
}

async function enter(page: Page, target: Locator) {
  await tabTo(page, target)
  await page.keyboard.press("Enter")
}

async function openHome(page: Page) {
  await page.goto("/")
  await expect(page.getByRole("button", { name: /^Normal/ })).toBeEnabled()
}

async function startDraft(page: Page, mode: "Normal" | "Sulit") {
  await openHome(page)
  await enter(page, page.getByRole("button", { name: new RegExp(`^${mode}`) }))
  await expect(page).toHaveURL(/#\/draft$/)
  await expect(spinButton(page)).toBeVisible()
}

interface Saved {
  config: RunConfig
  actions: Action[]
}

const readRun = (page: Page): Promise<Saved> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)

async function stateOf(page: Page): Promise<RunState> {
  const { config, actions } = await readRun(page)
  return replay(config, actions, catalog)
}

async function openRun(page: Page, config: RunConfig, actions: readonly Action[]) {
  await openHome(page)
  const run = JSON.stringify({ v: 1, savedAt: Date.now(), config, actions, name: "Uji", watched: 0 })
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RUN_KEY, run] as const)
  await page.goto("/#/draft")
  await page.reload()
}

const seededConfig = (mode: Mode, seed: string): RunConfig => ({
  mode,
  draftSeed: seed,
  seasonSeed: seed,
  engineVersion: ENGINE_VERSION,
  catalogVersion: digest(catalog),
})

/** Every text and attribute a reader of the DOM could find, without drawing coordinates and generated ids. */
async function domText(page: Page): Promise<string> {
  const raw = await page.evaluate(() => {
    const drawing = new Set(["d", "viewbox", "cx", "cy", "r", "x", "y", "x1", "x2", "y1", "y2", "width", "height"])
    const found: string[] = []
    for (const element of [document.body, ...document.body.querySelectorAll("*")]) {
      if (element.tagName === "SCRIPT" || element.tagName === "STYLE") continue
      for (const { name, value } of element.attributes) {
        if (!drawing.has(name.toLowerCase())) found.push(`${name}="${value}"`)
      }
      for (const node of element.childNodes) {
        if (node.nodeType === Node.TEXT_NODE && node.textContent) found.push(node.textContent)
      }
    }
    return found.join(" \n ")
  })
  const rules = Object.values(copy.skills).reduce((text, { effect }) => text.replaceAll(effect, ""), raw)
  return rules.replaceAll(/_r_[0-9a-z]+_/g, "").replaceAll(/animation-duration: \d+ms;?/g, "")
}

/** Ratings run from 60 to 95 and nothing else on a hidden screen is a number that large. */
async function expectNoHiddenValues(page: Page) {
  const text = await domText(page)
  expect(text.match(/(?<![\p{L}\d])(?:[6-9]\d)(?![\p{L}\d])[^\n]*/gu) ?? []).toEqual([])
  expect(text).not.toMatch(/Harga|budget|\d-\d+ musim/i)
}

/** Takes the first player the list allows, and answers the slot question when it is asked. */
async function pickFirst(page: Page) {
  await enter(page, openRows(page).first())
  await expect(slotDialog(page).or(spinButton(page))).toBeVisible()
  if (await slotDialog(page).isVisible()) await enter(page, slotDialog(page).locator(".slot-sheet__slot").first())
  await expect(spinButton(page)).toBeFocused()
}

async function spinAndStop(page: Page) {
  await enter(page, spinButton(page))
  await expect(stopButton(page)).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(stopButton(page)).toHaveCount(0)
}

/** Lets the wheel run to its own end, on a stopped clock so that the captures cannot miss the landing. */
async function watchFirstSpin(page: Page, mode: string) {
  await tabTo(page, spinButton(page))
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
  await page.keyboard.press("Enter")
  await expect(stopButton(page)).toBeFocused()
  const landed = page.locator(".wheel__caption[data-landed]")
  for (let tick = 0; tick < 4; tick++) await page.clock.runFor(100)
  await capture(page, `${mode}-2-spinning`, "allow")
  await expect(async () => {
    await page.clock.runFor(100)
    await expect(landed).toBeVisible({ timeout: 50 })
  }).toPass()
  await capture(page, `${mode}-3-landed`)
  await page.clock.resume()
  await expect(stopButton(page)).toHaveCount(0)
}

function enabledPlayerOfFilledRole(state: RunState) {
  return legal(state, catalog)
    .options.filter(({ blocked }) => blocked === null)
    .map(({ playerId }) => findPlayer(catalog, playerId))
    .find(({ role }) => state.slots[role] !== null)
}

async function keyboardDraft(page: Page, mode: "normal" | "hard") {
  test.slow()
  const hidden = mode === "normal"
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(error.message))
  await page.clock.install()
  await startDraft(page, hidden ? "Normal" : "Sulit")
  const budget = page.locator(".action-bar__hint")
  await expect(page.getByText("Data contoh", { exact: true })).toBeVisible()
  await expect(page.getByText(/Usulan undian: timmu menggantikan/)).toBeVisible()
  if (hidden) await expectNoHiddenValues(page)
  else await expect(budget).toContainText("Sisa budget40")
  await fits(page)
  await capture(page, `${mode}-1-start`)

  for (let pick = 1; pick <= SLOT_COUNT; pick++) {
    if (pick === 1) await watchFirstSpin(page, mode)
    else await spinAndStop(page)
    await expect(teamHeading(page)).toBeFocused()
    if (hidden) {
      await expect(rows(page).first()).toContainText("??")
      await expect(rows(page).first()).toContainText(/Unggulan|Mapan|Pelapis/)
      await expectNoHiddenValues(page)
    } else {
      await expect(rows(page).first()).toContainText(/Harga \d+/)
      await expect(budget).toContainText(/Sisa budget\d+/)
    }
    await fits(page)
    if (pick === 1 || pick === 5) await capture(page, `${mode}-4-list-${pick}`)
    await pickFirst(page)
    if (hidden) await expectNoHiddenValues(page)
    await fits(page)
  }

  await spinAndStop(page)
  await expect(takeCoach(page)).toBeVisible()
  if (hidden) await expectNoHiddenValues(page)
  await fits(page)
  await capture(page, `${mode}-5-coach`)
  await enter(page, takeCoach(page))

  await expect(page.getByRole("heading", { name: "Timmu siap" })).toBeFocused()
  await expect(page.getByRole("button", { name: /^OVR \d+,\d$/ })).toBeVisible()
  await expect(page.getByText(/^\d dari [89]$/)).toBeVisible()
  const ready = page.locator(".ready")
  await expect(ready.getByRole("heading", { name: copy.ready.table })).toBeVisible()
  await expect(ready.locator(".ready__numbers")).toHaveText(/^Perkiraan peringkat\d dari [89]$/)
  await expect(ready.locator(".ready__table li").nth(PLAYOFF_TEAMS)).toHaveText(copy.ready.cut(PLAYOFF_TEAMS))
  await expect(undoButton(page)).toHaveCount(0)
  await fits(page)
  await capture(page, `${mode}-6-ready`)

  const state = await stateOf(page)
  expect(state.phase).toBe("ready")
  await enter(page, startButton(page))
  await expect(page).toHaveURL(/#\/musim$/)
  expect((await readRun(page)).actions.at(-1)).toEqual({ t: "start" })
  expect(problems).toEqual([])
}

test("a full Normal draft by keyboard never shows a hidden value before the team is ready", async ({ page }) => {
  await keyboardDraft(page, "normal")
})

test("a full Hard draft by keyboard shows prices and the budget all the way", async ({ page }) => {
  await keyboardDraft(page, "hard")
})

test("the wheel keeps its result out of the accessible text until it lands", async ({ page }) => {
  await startDraft(page, "Normal")
  const main = page.getByRole("main")
  const before = await main.ariaSnapshot()
  await spinButton(page).click()
  await expect(stopButton(page)).toBeVisible()
  const during = await main.ariaSnapshot()
  const offer = findTeam(catalog, (await stateOf(page)).offer ?? "")
  const count = (text: string, part: string) => text.split(part).length - 1
  for (const secret of [offer.name, ...offer.players.map(({ name }) => name)])
    expect(count(during, secret)).toBeLessThanOrEqual(count(before, secret))

  await page.locator(".wheel").click()

  await expect(teamHeading(page)).toHaveText(offer.name)
  await expect(page.getByRole("status").filter({ hasText: "Keluar" })).toContainText(offer.name)
})

test("reduced motion shows the result at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await startDraft(page, "Normal")
  await spinButton(page).click()
  await expect(stopButton(page)).toHaveCount(0)
  await expect(rows(page).first()).toBeVisible()
  await expect(page.locator(".wheel")).toHaveCount(0)
})

test("a reload in the middle shows the same team, the same offer and no wheel", async ({ page }) => {
  await startDraft(page, "Normal")
  await spinAndStop(page)
  await pickFirst(page)
  await enter(page, spinButton(page))
  await expect(stopButton(page)).toBeVisible()
  const saved = await readRun(page)

  await page.reload()

  await expect(rows(page).first()).toBeVisible()
  await expect(stopButton(page)).toHaveCount(0)
  const offer = findTeam(catalog, replay(saved.config, saved.actions, catalog).offer ?? "")
  await expect(teamHeading(page)).toHaveText(offer.name)
  await expect(rows(page)).toHaveCount(offer.players.length)
  const picked = replay(saved.config, saved.actions, catalog).slots
  for (const playerId of Object.values(picked).filter((id) => id !== null))
    await expect(page.getByRole("region", { name: "Timmu" })).toContainText(findPlayer(catalog, playerId).name)
  expect(await readRun(page)).toEqual(saved)
  await expectNoHiddenValues(page)
})

test("undo goes back one pick and a filled role asks for a slot", async ({ page }) => {
  await startDraft(page, "Normal")
  await spinAndStop(page)
  const first = await teamHeading(page).innerText()
  await expect(undoButton(page)).toHaveCount(0)
  await pickFirst(page)
  await expect(undoButton(page)).toBeVisible()
  await capture(page, "undo")

  await enter(page, undoButton(page))

  await expect(teamHeading(page)).toHaveText(first)
  await expect(page.locator(".action-bar__hint")).toContainText("0/6")
  await expect(undoButton(page)).toHaveCount(0)

  await pickFirst(page)
  await spinAndStop(page)
  await expect(undoButton(page)).toHaveCount(0)
  let clash = enabledPlayerOfFilledRole(await stateOf(page))
  while (!clash) {
    await enter(page, rerollButton(page))
    await enter(page, stopButton(page))
    await expect(teamHeading(page)).toBeFocused()
    clash = enabledPlayerOfFilledRole(await stateOf(page))
  }
  await openRows(page).filter({ hasText: clash.name }).click()
  await expect(slotDialog(page)).toContainText("sudah terisi")
  await expect(slotDialog(page).locator(".slot-sheet__slot")).toHaveCount(SLOT_COUNT - 1)
  await expect(slotDialog(page)).toContainText("Penalti")
  await expectNoHiddenValues(page)
  await capture(page, "slot-sheet")

  await page.keyboard.press("Escape")
  await expect(slotDialog(page)).toBeHidden()
  await expect(rows(page).first()).toBeVisible()
})

test("two rerolls are counted down and then refused", async ({ page }) => {
  await startDraft(page, "Normal")
  await spinAndStop(page)
  for (const left of [2, 1]) {
    await expect(rerollButton(page)).toHaveText(`Putar ulang (sisa ${left})`)
    const before = (await stateOf(page)).offer
    await enter(page, rerollButton(page))
    await enter(page, stopButton(page))
    await expect(teamHeading(page)).toBeFocused()
    expect((await stateOf(page)).offer).not.toBe(before)
  }
  await expect(rerollButton(page)).toHaveText("Putar ulang (sisa 0)")
  await expect(rerollButton(page)).toBeDisabled()
})

test("the chips and the league choice explain themselves", async ({ page }) => {
  await startDraft(page, "Normal")
  await spinAndStop(page)
  await pickFirst(page)

  await page.getByRole("button", { name: /^OVR/ }).click()
  const ovr = page.getByRole("dialog", { name: /^OVR/ })
  await expect(ovr).toContainText("Rating disembunyikan")
  await expectNoHiddenValues(page)
  await capture(page, "ovr-hidden")
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: /^Chemistry/ }).click()
  await expect(page.getByRole("dialog", { name: /^Chemistry/ })).toContainText("organisasi yang sama")
  await capture(page, "chemistry")
  await page.keyboard.press("Escape")

  await page.getByRole("button", { name: /^Ganti: .*tim yang digantikan/ }).click()
  const sheet = page.getByRole("dialog", { name: "Liga dan tim" })
  await expect(sheet).toContainText("usulan")
  await expect(sheet.getByRole("listitem").filter({ hasText: copy.league.current })).toHaveCount(1)
  await capture(page, "league-sheet")
  const oldest = catalog.seasons[0]
  if (!oldest) throw new Error("the catalog has no season")
  await sheet.getByRole("button", { name: `Musim ${oldest.number}`, exact: true }).click()
  expect((await stateOf(page)).seasonId).toBe(oldest.id)
  const other = oldest.teamIds.find((id) => id !== catalog.seasons[0]?.teamIds[0]) ?? oldest.teamIds[0] ?? ""
  await sheet.getByRole("button", { name: findTeam(catalog, other).name }).click()
  expect((await stateOf(page)).replacedTeamId).toBe(other)
  await sheet.getByRole("button", { name: "Selesai" }).click()
  await fits(page)
})

test("the league sheet compares the weight of every season without showing ratings", async ({ page }) => {
  await startDraft(page, "Normal")
  const strengths = seasonStrengths(catalog)
  await page.getByRole("button", { name: /^Ganti: .*tim yang digantikan/ }).click()
  const sheet = page.getByRole("dialog", { name: "Liga dan tim" })
  const currentId = (await stateOf(page)).seasonId
  await expect(sheet.getByTestId("league-strength")).toHaveText(
    ui.seasonStrength.sentence[strengths[currentId] ?? "typical"],
  )
  const list = sheet.getByRole("list", { name: ui.seasonStrength.listLabel })
  await expect(list.getByRole("listitem")).toHaveCount(catalog.seasons.length)
  for (const [index, entry] of catalog.seasons.entries()) {
    await expect(list.getByRole("listitem").nth(index).locator("strong")).toHaveText(
      ui.seasonStrength[strengths[entry.id] ?? "typical"],
    )
  }

  const currentStrength = strengths[currentId] ?? "typical"
  const candidates = catalog.seasons.filter(({ id }) => id !== currentId)
  const other = candidates.find(({ id }) => (strengths[id] ?? "typical") !== currentStrength) ?? candidates[0]
  if (!other) throw new Error("the catalog has only one season")
  await sheet.getByRole("button", { name: `Musim ${other.number}`, exact: true }).click()
  await expect(sheet.getByTestId("league-strength")).toHaveText(
    ui.seasonStrength.sentence[strengths[other.id] ?? "typical"],
  )
  await expectNoHiddenValues(page)
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await fits(page)
})

/** A Hard draft that always buys the dearest player, until the next offer holds one the budget cannot pay. */
function overspentRun(): { config: RunConfig; actions: readonly Action[]; state: RunState } {
  for (let attempt = 0; attempt < 50; attempt++) {
    const config = seededConfig("hard", `e2e-budget-${attempt}`)
    const actions: Action[] = []
    let state = createRun(config, catalog)
    while (state.phase === "spin" || state.phase === "pick") {
      const { options } = legal(state, catalog)
      if (options.some(({ blocked }) => blocked === "budget")) return { config, actions, state }
      const dearest = options
        .filter(({ blocked }) => blocked === null)
        .toSorted((a, b) => (b.price ?? 0) - (a.price ?? 0))[0]
      const role = dearest && findPlayer(catalog, dearest.playerId).role
      const slot = dearest?.slots.find((entry) => entry.slot === role)?.slot ?? dearest?.slots[0]?.slot
      const action: Action = dearest && slot ? { t: "pick", playerId: dearest.playerId, slot } : { t: "spin" }
      actions.push(action)
      state = reduce(state, action, catalog)
    }
  }
  throw new Error("no seed led to a player the budget cannot pay")
}

test("a player the Hard budget cannot pay is disabled and says why", async ({ page }) => {
  const { config, actions, state } = overspentRun()
  await openRun(page, config, actions)
  const blocked = legal(state, catalog).options.filter((option) => option.blocked === "budget")

  for (const { playerId, price } of blocked) {
    const row = rows(page).filter({ hasText: findPlayer(catalog, playerId).name })
    await expect(row).toBeDisabled()
    await expect(row).toContainText("Budget tidak cukup")
    await expect(row).toContainText(`Harga ${price}`)
  }
  await expect(page.locator(".action-bar__hint")).toContainText(`Sisa budget${legal(state, catalog).budget}`)
  await fits(page)
  await rows(page).last().scrollIntoViewIfNeeded()
  await capture(page, "hard-unaffordable")
})

test("a practice run that opens the draft goes to practice", async ({ page }) => {
  await openRun(page, seededConfig("practice", "e2e-practice"), [])
  await expect(page).toHaveURL(/#\/latihan$/)
})

test("a visit without a run goes home", async ({ page }) => {
  await page.goto("/#/draft")
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole("button", { name: /^Normal/ })).toBeVisible()
})
