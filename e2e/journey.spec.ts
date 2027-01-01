import { readFileSync } from "node:fs"
import { type Action, type Catalog, digest, legal, type RunConfig, type RunState, replay } from "@moonrise/engine"
import { expect, type Page, test } from "@playwright/test"
import { broadcastCopy } from "../apps/web/src/copy/id/broadcast.ts"
import { practice as practiceCopy } from "../apps/web/src/copy/id/practice.ts"
import { result as resultCopy } from "../apps/web/src/copy/id/result.ts"
import { season as copy } from "../apps/web/src/copy/id/season.ts"

const RUN_KEY = "moonrise.v1.run"
const HISTORY_KEY = "moonrise.v1.history"
const SLOT_COUNT = 6
const origin = `http://localhost:${process.env.E2E_PORT ?? 4173}`

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)

interface Saved {
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly watched: number
}

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true })
const between = (page: Page) => page.locator('[data-view="between"]')
const midView = (page: Page) => page.locator('[data-view="mid"]')
const broadcast = (page: Page) => page.getByRole("region", { name: broadcastCopy.screen })
const verdict = (page: Page) => page.locator(".result > .season .verdict__league")
const checkpoint = (page: Page) => page.getByRole("dialog", { name: copy.swap.title })
const listedPlayers = (page: Page) => page.locator(".draft__list button.player-row:enabled")
const spinButton = (page: Page) => button(page, /^Putar (roda|pelatih)$/)

const readSaved = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "null"), key)
const readRun = (page: Page): Promise<Saved> => readSaved(page, RUN_KEY)
async function stateOf(page: Page): Promise<RunState> {
  const { config, actions } = await readRun(page)
  return replay(config, actions, catalog)
}

/** Everything a visitor should never cause: errors of any kind and requests to another place. */
function collectProblems(page: Page): readonly string[] {
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(`error: ${error.message}`))
  page.on("console", (message) => message.type() === "error" && problems.push(`console: ${message.text()}`))
  page.on("requestfailed", (request) => problems.push(`failed request: ${request.url()}`))
  page.on("request", (request) => {
    const url = request.url()
    if (!url.startsWith(`${origin}/`) && !url.startsWith("data:")) problems.push(`foreign request: ${url}`)
  })
  return problems
}

/** The app draws its seeds from here, so every journey is the same season on every run and a failure can be repeated. */
async function fixSeeds(page: Page, name: string) {
  await page.addInitScript(
    (start) => {
      let value = start
      crypto.getRandomValues = (array) => {
        if (!(array instanceof Uint8Array)) throw new TypeError("only bytes are expected")
        for (let i = 0; i < array.length; i++) {
          value = (Math.imul(value, 1_664_525) + 1_013_904_223) >>> 0
          array[i] = value >>> 24
        }
        return array
      }
    },
    Number.parseInt(digest(name), 16),
  )
}

async function draftTeam(page: Page) {
  await expect(page).toHaveURL(/#\/draft$/)
  const slotSheet = page.getByRole("dialog", { name: /main di mana\?$/ })
  for (let pick = 0; pick < SLOT_COUNT; pick++) {
    await spinButton(page).click()
    await listedPlayers(page).first().click()
    await expect(slotSheet.or(spinButton(page))).toBeVisible()
    if (await slotSheet.isVisible()) await slotSheet.locator(".slot-sheet__slot").first().click()
  }
  await spinButton(page).click()
  await button(page, "Ambil pelatih").click()
  await button(page, "Mulai musim").click()
}

async function buildTeam(page: Page) {
  await expect(page).toHaveURL(/#\/latihan$/)
  const picker = page.getByRole("dialog")
  for (const slot of ["EXP", "JGL", "MID", "GOLD", "ROAM", "SUB", "COACH"]) {
    await page.locator(`.practice-slot[data-slot="${slot}"]`).click()
    await picker.locator("li:not([hidden]) > .player-row:enabled, .coach-row:enabled").first().click()
    await expect(picker).toBeHidden()
  }
  await button(page, "Mulai liga").click()
}

/** Takes the offer: one spin, the first player the list allows, and the reserve leaves. */
async function takeMidOffer(page: Page) {
  await button(page, copy.mid.spin).click()
  await listedPlayers(page).first().click()
  await page.getByRole("dialog").locator('button[data-slot="SUB"]').click()
  await expect(between(page)).toBeVisible()
}

/** Follows the first advice of the season and keeps the line-up after that. */
async function answerCheckpoint(page: Page) {
  const state = await stateOf(page)
  if (!legal(state, catalog).swaps.some(({ gain10 }) => gain10 > 0)) return
  await expect(checkpoint(page)).toBeVisible()
  if ((await readRun(page)).actions.every(({ t }) => t !== "swap")) {
    await checkpoint(page)
      .getByRole("button", { name: /^Tukar, / })
      .first()
      .click()
    await expect.poll(async () => (await readRun(page)).actions.at(-1)?.t).toBe("swap")
    return answerCheckpoint(page)
  }
  await button(page, copy.swap.keep).click()
  await expect(checkpoint(page)).toBeHidden()
}

async function watchStage(page: Page) {
  await button(page, /^(Mainkan |Lihat tahap ini)/).click()
  await expect(broadcast(page)).toBeVisible()
  const highlights = button(page, broadcastCopy.highlights)
  if ((await highlights.count()) > 0 && (await highlights.getAttribute("aria-pressed")) === "false")
    await highlights.click()

  // One place on the screen: it skips first and goes on after that. A stage without a match only goes on.
  const next = broadcast(page).getByRole("button", { name: broadcastCopy.continue, exact: true })
  const skip = broadcast(page).getByRole("button", { name: broadcastCopy.skip, exact: true })
  await skip.or(next).click()
  await expect(next.or(between(page)).or(midView(page)).or(verdict(page))).toBeVisible()
  if (await next.isVisible()) await next.click()
  await expect(broadcast(page)).toHaveCount(0)
}

/** Plays every stage, answers what the season asks, and stops on the result screen. */
async function playSeason(page: Page) {
  for (let turn = 0; turn < 30; turn++) {
    await expect(between(page).or(midView(page)).or(verdict(page))).toBeVisible()
    if (await verdict(page).isVisible()) return
    if (await midView(page).isVisible()) await takeMidOffer(page)
    const summary = button(page, copy.out.action)
    if (await summary.isVisible()) {
      await summary.click()
      await expect(verdict(page)).toBeVisible()
      return
    }
    await answerCheckpoint(page)
    await watchStage(page)
  }
  throw new Error("the season never ended")
}

const MODES = [
  { mode: "normal", label: "Normal", makeTeam: draftTeam, recorded: 1 },
  { mode: "hard", label: "Sulit", makeTeam: draftTeam, recorded: 1 },
  { mode: "practice", label: "Latihan", makeTeam: buildTeam, recorded: 0 },
] as const

for (const { mode, label, makeTeam, recorded } of MODES) {
  test(`a new visitor plays a whole ${label} season and starts the next one`, async ({ page }) => {
    test.setTimeout(180_000)
    const problems = collectProblems(page)
    await fixSeeds(page, `journey-${mode}-${test.info().project.name}`)

    await page.goto("/")
    expect(await page.evaluate(() => localStorage.length)).toBe(0)
    await page.getByRole("textbox", { name: "Namamu" }).fill("Tari")
    await page.getByRole("button", { name: new RegExp(`^${label}`) }).click()
    await makeTeam(page)
    await expect(page).toHaveURL(/#\/musim$/)
    await playSeason(page)

    await expect(page).toHaveURL(/#\/hasil$/)
    const first = await readRun(page)
    const state = await stateOf(page)
    expect(state.phase).toBe("done")
    await expect(verdict(page)).toHaveText(resultCopy.leagueHeadline(state.league.me ?? [0, 0]))
    await expect(page.locator(".entry")).toHaveCount(recorded)
    expect((await readSaved(page, HISTORY_KEY)) ?? []).toHaveLength(recorded)

    await button(page, resultCopy.again).click()
    if (mode === "practice") {
      await expect(page.locator(".practice-slot[data-filled]")).toHaveCount(0)
      await expect(button(page, practiceCopy.start)).toBeDisabled()
    } else {
      await spinButton(page).click()
      await expect(listedPlayers(page).first()).toBeVisible()
    }
    const second = await readRun(page)
    expect(second).toMatchObject({ config: { mode }, name: "Tari", watched: 0 })
    expect(second.config.draftSeed).not.toBe(first.config.draftSeed)
    expect(second.config.seasonSeed).not.toBe(first.config.seasonSeed)
    expect(problems).toEqual([])
  })
}
