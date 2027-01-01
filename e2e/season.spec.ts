import { readFileSync } from "node:fs"
import {
  type Action,
  type Catalog,
  digest,
  findPlayer,
  findTeam,
  legal,
  ME,
  type Mode,
  price,
  type RunConfig,
  type RunState,
  replay,
  stageIds,
} from "@moonrise/engine"
import { expect, type Page, test } from "@playwright/test"
import { season as copy } from "../apps/web/src/copy/id/season.ts"
import { ui } from "../apps/web/src/copy/id/ui.ts"
import { bots, configFor, type PlayedRun, playRun } from "../packages/engine/balance/bots.ts"

const RUN_KEY = "moonrise.v1.run"
const PLAY = /^(Mainkan |Lihat tahap ini)/

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)
const seasonWith = (teams: number): string => {
  const season = catalog.seasons.find(({ teamIds }) => teamIds.length === teams)
  if (!season) throw new Error(`no season with ${teams} teams`)
  return season.id
}

interface Saved {
  readonly config: RunConfig
  readonly actions: readonly Action[]
  readonly watched: number
}

const broadcast = (page: Page) => page.getByRole("region", { name: "Siaran pertandingan" })
const between = (page: Page) => page.locator('[data-view="between"]')
const midView = (page: Page) => page.locator('[data-view="mid"]')
const playButton = (page: Page) => page.getByRole("button", { name: PLAY })
const summaryButton = (page: Page) => page.getByRole("button", { name: copy.out.action })
const checkpoint = (page: Page) => page.getByRole("dialog", { name: copy.swap.title })
const keep = (page: Page) => page.getByRole("button", { name: copy.swap.keep })
const midSpin = (page: Page) => page.getByRole("button", { name: copy.mid.spin, exact: true })
const midSkip = (page: Page) => page.getByRole("button", { name: copy.mid.skip, exact: true })
const midRows = (page: Page) => page.locator(".draft__list button.player-row")

const readRun = (page: Page): Promise<Saved> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)
const stateOfSaved = ({ config, actions }: Saved): RunState => replay(config, actions, catalog)
const stateOf = async (page: Page): Promise<RunState> => stateOfSaved(await readRun(page))
const runDigest = ({ series, table, league, event }: RunState): string => digest({ series, table, league, event })
const plays = (actions: readonly Action[]): number => actions.filter(({ t }) => t === "play").length
const myMatch = (series: RunState["series"], stageId: string) =>
  series.some((entry) => entry.stageId === stageId && entry.teamIds.includes(ME))

async function capture(page: Page, name: string) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    animations: "disabled",
  })
}

async function fits(page: Page) {
  const size = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight - innerHeight,
    width: document.documentElement.scrollWidth - innerWidth,
  }))
  expect(size).toEqual({ height: 0, width: 0 })
}

async function writeSave(page: Page, text: string) {
  await page.goto("/")
  await expect(page.getByRole("button", { name: /^Normal/ })).toBeEnabled()
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [RUN_KEY, text] as const)
}

/** Opens the season with a saved run in which every played stage was already watched. */
async function openRun(page: Page, { config, actions }: Pick<Saved, "config" | "actions">) {
  const run = { v: 1, savedAt: Date.now(), config, actions, name: "Uji", watched: plays(actions) }
  await writeSave(page, JSON.stringify(run))
  await page.goto("/#/musim")
  await page.reload()
}

/** The first seed whose bot run reaches what the case needs. */
function search(mode: Mode, name: string, make: (config: RunConfig) => PlayedRun | null): PlayedRun {
  for (let i = 0; i < 400; i++) {
    const found = make(configFor(mode, `e2e-${name}-${i}`, catalog))
    if (found) return found
  }
  throw new Error(`no seed for ${name}`)
}

const atCheckpoint = (state: RunState) =>
  state.phase === "between" && legal(state, catalog).swaps.some(({ gain10 }) => gain10 > 0)

/** Skips the broadcast on screen and goes on. */
async function watchOut(page: Page) {
  const skip = broadcast(page).getByRole("button", { name: "Lewati", exact: true })
  const next = broadcast(page).getByRole("button", { name: "Lanjut", exact: true })
  await expect(skip.or(next)).toBeVisible()
  await expect(async () => {
    if ((await broadcast(page).count()) === 0) return
    if (await skip.isVisible()) await skip.click({ timeout: 1000 })
    await next.click({ timeout: 1000 })
  }).toPass()
  await expect(broadcast(page)).toHaveCount(0)
}

async function playStage(page: Page) {
  await playButton(page).click()
  await expect(broadcast(page)).toBeVisible()
  await watchOut(page)
}

/** Waits for the checkpoint when the engine offers a better line-up, and keeps the line-up. */
async function keepLineup(page: Page) {
  if (!atCheckpoint(await stateOf(page))) return
  await expect(checkpoint(page)).toBeVisible()
  await keep(page).click()
  await expect(checkpoint(page)).toBeHidden()
}

/** Goes through the season without decisions of its own until the result screen. */
async function skipToResult(page: Page) {
  for (let turn = 0; turn < 30; turn++) {
    await expect(between(page).or(midView(page))).toBeVisible()
    if (await midView(page).isVisible()) {
      await midSkip(page).click()
      await expect(between(page)).toBeVisible()
    }
    if (await summaryButton(page).isVisible()) {
      await summaryButton(page).click()
      return
    }
    await keepLineup(page)
    await playStage(page)
    if ((await stateOf(page)).phase === "done") return
  }
  throw new Error("the season never ended")
}

async function expectFinished(page: Page) {
  await expect(page).toHaveURL(/#\/hasil$/)
  const run = await readRun(page)
  const state = stateOfSaved(run)
  const season = catalog.seasons.find(({ id }) => id === state.seasonId)
  if (!season) throw new Error("unknown season")
  expect(state.phase).toBe("done")
  expect(run.watched).toBe(stageIds(season).length)
}

async function draftByHand(page: Page, seasonId: string) {
  const number = catalog.seasons.find(({ id }) => id === seasonId)?.number
  await page.goto("/")
  await page.getByRole("button", { name: /^Normal/ }).click()
  await page.getByRole("button", { name: `Musim ${number}`, exact: true }).click()
  const spin = page.getByRole("button", { name: /^Putar (roda|pelatih)$/ })
  const rows = page.locator(".draft__list button.player-row:enabled")
  const sheet = page.getByRole("dialog", { name: /main di mana\?$/ })
  for (let pick = 0; pick < 6; pick++) {
    await spin.click()
    await rows.first().click()
    await expect(sheet.or(spin)).toBeVisible()
    if (await sheet.isVisible()) await sheet.locator(".slot-sheet__slot").first().click()
  }
  await spin.click()
  await page.getByRole("button", { name: "Ambil pelatih" }).click()
  await page.getByRole("button", { name: "Mulai musim" }).click()
}

test("an 8-team season is played from the first spin to the result with skips", async ({ page }) => {
  test.slow()
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(error.message))
  await page.emulateMedia({ reducedMotion: "reduce" })
  await draftByHand(page, seasonWith(8))

  await expect(page).toHaveURL(/#\/musim$/)
  await expect(between(page)).toHaveAttribute("data-stage", "w1")
  await expect(between(page).getByRole("img", { name: /0 menang, 0 kalah, 14 belum dimainkan/ })).toBeVisible()
  await fits(page)
  await capture(page, "1-week1")

  await playButton(page).click()
  await expect(broadcast(page)).toBeVisible()
  await fits(page)
  await capture(page, "2-broadcast")
  if (test.info().project.name !== "laptop") {
    await page.getByRole("tab", { name: "Klasemen" }).click()
    await fits(page)
  }
  await watchOut(page)
  await expect(between(page)).toHaveAttribute("data-stage", "w2")
  // In the view, or in the checkpoint sheet that opened over it: never lost on the body.
  await expect.poll(() => page.evaluate(() => document.activeElement?.closest("main") !== null)).toBe(true)

  await skipToResult(page)
  await expectFinished(page)
  await page.goto("/#/musim")
  await expect(page).toHaveURL(/#\/hasil$/)
  expect(problems).toEqual([])
})

/** A Hard run that reaches the event final, so every stage and both brackets are on the way. */
const finalist = search("hard", "finalist", (config) => {
  const run = playRun(config, catalog, bots.sharp, { seasonId: seasonWith(9) })
  return run.state.series.some(({ stageId, teamIds }) => stageId === "e6" && teamIds.includes(ME)) ? run : null
})
const startOf = ({ config, actions }: PlayedRun) => ({
  config,
  actions: actions.slice(0, actions.findIndex(({ t }) => t === "start") + 1),
})

test("a 9-team season is played to the event final through the interface and ends on the same digest", async ({
  page,
}) => {
  test.slow()
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(error.message))
  await page.emulateMedia({ reducedMotion: "reduce" })
  const start = startOf(finalist)
  await openRun(page, start)
  await expect(between(page)).toBeVisible()

  const captured = new Set<string>()
  const once = async (name: string) => {
    if (captured.has(name)) return
    captured.add(name)
    await fits(page)
    await capture(page, name)
  }

  for (const action of finalist.actions.slice(start.actions.length)) {
    switch (action.t) {
      case "swap": {
        await expect(checkpoint(page)).toBeVisible()
        const reserve = findPlayer(catalog, (await stateOf(page)).slots.SUB ?? "")
        await page.getByRole("button", { name: copy.swap.actionFor(reserve.name, action.role) }).click()
        break
      }
      case "midSpin":
        await midSpin(page).click()
        break
      case "midSkip":
        await midSkip(page).click()
        break
      case "midPick":
        await midRows(page)
          .filter({ hasText: findPlayer(catalog, action.playerId).name })
          .click()
        await page.getByRole("dialog").locator(`button[data-slot="${action.slot}"]`).click()
        break
      case "play": {
        const state = await stateOf(page)
        const stage = state.stage ?? ""
        if (atCheckpoint(state)) {
          await expect(checkpoint(page)).toBeVisible()
          await keep(page).click()
        }
        await expect(between(page)).toHaveAttribute("data-stage", stage)
        if (stage === "w4") await once("4-week4")
        if (stage === "p1") await once("8-playoffs")
        if (stage === "p5") await once("9-playoffs-late")
        if (stage === "e2") await once("10-event")
        if (stage === "e6") await once("11-event-final")
        await playButton(page).click()
        await expect(broadcast(page)).toBeVisible()
        const after = finalist.state.series
        if (stage === "p1" && !myMatch(after, stage)) await once("12-no-match")
        await watchOut(page)
        break
      }
      default:
        throw new Error(`the season has no ${action.t}`)
    }
  }

  await expectFinished(page)
  expect(runDigest(await stateOf(page))).toBe(runDigest(finalist.state))
  expect(problems).toEqual([])
})

/** Reloads and checks that the save, and so the run digest, did not change. */
async function reloadKeeps(page: Page) {
  const saved = await readRun(page)
  await page.reload()
  await expect(between(page).or(midView(page)).or(broadcast(page))).toBeVisible()
  const again = await readRun(page)
  expect(again).toEqual(saved)
  expect(runDigest(stateOfSaved(again))).toBe(runDigest(stateOfSaved(saved)))
}

test("a reload at a checkpoint and in the middle of a broadcast restores the same run", async ({ page }) => {
  const run = search("normal", "checkpoint", (config) => {
    const played = playRun(config, catalog, bots.clue, {
      until: (state) => (state.stage === "w3" || state.stage === "w4") && atCheckpoint(state),
    })
    return atCheckpoint(played.state) ? played : null
  })
  await openRun(page, run)
  await expect(checkpoint(page)).toBeVisible()

  await reloadKeeps(page)

  await expect(checkpoint(page)).toContainText(copy.swap.incoming)
  await expect(checkpoint(page)).toContainText(copy.swap.outgoing)
  await expect(checkpoint(page)).toContainText(/OVR \+\d+,\d/)
  await expect(checkpoint(page).getByRole("heading", { name: copy.swap.title })).toBeFocused()
  await capture(page, "3-checkpoint")
  await keep(page).click()
  const advice = page.getByRole("button", { name: copy.lineup.advice })
  await expect(advice).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.musim-lineup [data-slot="SUB"]')).toContainText(ui.slotShort.SUB)
  await fits(page)
  await capture(page, "3-advice")
  await advice.click()
  await expect(checkpoint(page)).toBeVisible()
  const [offer] = legal(run.state, catalog).swaps.filter(({ gain10 }) => gain10 > 0)
  const reserveId = run.state.slots.SUB
  if (!offer || reserveId === null) throw new Error("no swap offered")
  const reserve = findPlayer(catalog, reserveId).name
  await page.getByRole("button", { name: copy.swap.actionFor(reserve, offer.role) }).click()
  await expect.poll(async () => (await stateOf(page)).slots[offer.role]).toBe(reserveId)
  await keepLineup(page)

  await page.getByRole("button", { name: /^OVR \d+,\d/ }).click()
  await expect(page.getByRole("dialog", { name: /^OVR/ })).toContainText(copy.ovr.chemistry)
  await capture(page, "13-ovr")
  await page.keyboard.press("Escape")

  await playButton(page).click()
  await expect(broadcast(page)).toBeVisible()
  const heading = await broadcast(page).getByRole("heading", { level: 1 }).innerText()
  const watched = (await readRun(page)).watched

  await reloadKeeps(page)

  await expect(broadcast(page).getByRole("heading", { level: 1 })).toHaveText(heading, { useInnerText: true })
  expect((await readRun(page)).watched).toBe(watched)
  await watchOut(page)
  await expect.poll(async () => (await readRun(page)).watched).toBe(watched + 1)
  await expect(between(page)).toBeVisible()
})

const outsideTopSix = search("hard", "mid", (config) => {
  const played = playRun(config, catalog, bots.random, { until: "midOffer" })
  return played.state.phase === "midOffer" ? played : null
})

test("the mid-season offer survives a reload and replaces any one player", async ({ page }) => {
  await openRun(page, outsideTopSix)
  await expect(midView(page)).toContainText(copy.mid.offer)
  await expect(midView(page)).toContainText(copy.mid.hard)
  await expect(midView(page).locator("[data-budget] dd")).toHaveText(
    `${legal(outsideTopSix.state, catalog).budget ?? Number.NaN}`,
  )
  for (const [slot, playerId] of Object.entries(outsideTopSix.state.slots))
    await expect(midView(page).locator(`.musim-lineup [data-slot="${slot}"]`)).toContainText(
      ui.price(price(findPlayer(catalog, playerId ?? "").rating)),
    )
  const [skipBox, spinBox] = [await midSkip(page).boundingBox(), await midSpin(page).boundingBox()]
  expect(skipBox?.width).toBeCloseTo(spinBox?.width ?? Number.NaN, 0)
  await fits(page)
  await capture(page, "5-mid-offer")

  await reloadKeeps(page)
  await midSpin(page).click()
  await expect(page.locator(".wheel")).toBeVisible()
  await fits(page)
  await capture(page, "6-mid-wheel")
  await expect(page.getByRole("button", { name: copy.mid.stop })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.locator(".panel__head h2")).toBeFocused()
  const offered = await stateOf(page)
  const team = findTeam(catalog, offered.offer ?? "")
  await reloadKeeps(page)

  await expect(page.getByRole("heading", { name: team.name })).toBeVisible()
  await expect(midRows(page)).toHaveCount(team.players.length)
  await fits(page)
  await capture(page, "6-mid-list")
  await page.locator(".draft__list button.player-row:enabled").first().click()
  const sheet = page.getByRole("dialog", { name: /^Ganti siapa dengan/ })
  await expect(sheet.locator("button[data-slot]")).toHaveCount(6)
  await capture(page, "7-mid-replace")
  await sheet.locator('button[data-slot="SUB"]').click()

  await expect(between(page)).toBeVisible()
  expect((await readRun(page)).actions.at(-1)).toMatchObject({ t: "midPick", slot: "SUB" })
})

test("the mid-season offer can be skipped before and after the spin", async ({ page }) => {
  await openRun(page, outsideTopSix)
  await midSkip(page).click()
  await expect(between(page)).toBeVisible()
  expect((await readRun(page)).actions.at(-1)).toEqual({ t: "midSkip" })

  await openRun(page, outsideTopSix)
  await midSpin(page).click()
  await midSkip(page).click()
  await expect(between(page)).toBeVisible()
  const saved = await readRun(page)
  expect(saved.actions.slice(-2)).toEqual([{ t: "midSpin" }, { t: "midSkip" }])
  expect(stateOfSaved(saved).slots).toEqual(outsideTopSix.state.slots)
})

test("a reload in the playoffs and during the event final offers the same view and broadcast", async ({ page }) => {
  const season = catalog.seasons.find(({ id }) => id === finalist.state.seasonId)
  if (!season) throw new Error("unknown season")
  const playedAt = finalist.actions.flatMap(({ t }, at) => (t === "play" ? [at] : []))
  const upTo = (stage: string) => ({
    config: finalist.config,
    actions: finalist.actions.slice(0, playedAt[stageIds(season).indexOf(stage)]),
  })

  await openRun(page, upTo("p3"))
  await expect(between(page)).toHaveAttribute("data-kind", "playoffs")
  const final = page.locator('.musim-match[data-series="p4-0"]')
  await expect(final).toContainText(copy.bracket.loserOf("Final atas"))
  await expect(final).toContainText(copy.bracket.winnerOf("Semifinal bawah"))
  const bracket = await page.locator(".musim-bracket__rounds").innerText()
  await reloadKeeps(page)
  await expect(page.locator(".musim-bracket__rounds")).toHaveText(bracket, { useInnerText: true })

  await openRun(page, upTo("e6"))
  await keepLineup(page)
  await expect(page.locator('.musim-match[data-series="e6-0"]')).toHaveAttribute("data-status", "next")
  await playButton(page).click()
  await expect(broadcast(page)).toContainText("Grand final Purnama")
  await expect(page.getByTestId("series-score")).toContainText("0–0")

  await reloadKeeps(page)

  await expect(broadcast(page)).toContainText("Grand final Purnama")
  await expect(page.getByTestId("series-score")).toContainText("0–0")
  await watchOut(page)
  await expectFinished(page)
  expect(runDigest(await stateOf(page))).toBe(runDigest(finalist.state))
})

test("a team that is out sees no decision and jumps to the summary", async ({ page }) => {
  const run = search("normal", "out", (config) => {
    const played = playRun(config, catalog, bots.random, {
      until: (state) => state.stage === "p1" && (state.league[ME]?.[0] ?? 0) > 6,
    })
    return played.state.stage === "p1" && (played.state.league[ME]?.[0] ?? 0) > 6 ? played : null
  })
  await openRun(page, run)

  await expect(between(page)).toContainText(copy.out.title)
  await expect(between(page)).toContainText("di luar enam besar")
  await expect(between(page).locator(".musim__head")).toContainText(copy.out.status.missed)
  await expect(checkpoint(page)).toBeHidden()
  await expect(playButton(page)).toHaveCount(0)
  await fits(page)
  await capture(page, "14-out")

  await summaryButton(page).click()

  await expectFinished(page)
})

test("a corrupted save goes home with a notice", async ({ page }) => {
  await writeSave(page, "{ broken")
  await page.goto("/#/musim")
  await page.reload()

  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole("alert")).toContainText("Musim tersimpan rusak")
})

test("a changed catalog offers the same team in Practice", async ({ page }) => {
  const run = playRun(configFor("normal", "e2e-changed", catalog), catalog, bots.clue, {
    until: (state) => state.stage === "w3",
  })
  await page.route(/sample.*\.json/, (route) =>
    route.fulfill({ json: { ...catalog, version: `${catalog.version}-changed` } }),
  )
  await openRun(page, run)

  await expect(page).toHaveURL(/#\/$/)
  await page.getByRole("button", { name: "Pakai tim ini di Latihan" }).click()

  await expect(page).toHaveURL(/#\/latihan$/)
  for (const playerId of Object.values(run.state.slots))
    await expect(page.getByRole("main")).toContainText(findPlayer(catalog, playerId ?? "").name)
})

test("a second tab makes the first one stop saving", async ({ page, context }) => {
  const run = playRun(configFor("normal", "e2e-tabs", catalog), catalog, bots.clue, { until: "between" })
  await openRun(page, run)
  await expect(between(page)).toBeVisible()

  const second = await context.newPage()
  await second.goto("/#/musim")
  await playButton(second).click()
  await expect(broadcast(second)).toBeVisible()
  const written = await readRun(second)

  await expect(page.getByRole("alert")).toContainText("Musim ini dibuka di tab lain")
  // A tab in the background gets no animation frames, so the first one has to be in front again.
  await page.bringToFront()
  await capture(page, "15-other-tab")
  await playButton(page).click()
  await expect(broadcast(page)).toBeVisible()
  await watchOut(page)
  expect(await readRun(second)).toEqual(written)
})

test("a Practice season has no mid-season offer", async ({ page }) => {
  const run = playRun(configFor("practice", "e2e-practice", catalog), catalog, bots.clue, {
    until: (state) => state.stage === "w5",
  })
  await openRun(page, run)
  await keepLineup(page)

  await playStage(page)

  await expect(between(page)).toHaveAttribute("data-stage", "w6")
  await expect(midView(page)).toHaveCount(0)
})

test("a visit without a season goes where the run is", async ({ page }) => {
  await page.goto("/#/musim")
  await expect(page).toHaveURL(/#\/$/)

  await writeSave(
    page,
    JSON.stringify({
      v: 1,
      savedAt: Date.now(),
      config: configFor("normal", "e2e-draft", catalog),
      actions: [],
      name: "Uji",
      watched: 0,
    }),
  )
  await page.goto("/#/musim")
  await page.reload()
  await expect(page).toHaveURL(/#\/draft$/)
})

test("the fade at the end of the mid-season list covers no player", async ({ page }) => {
  const run = search("hard", "fade", (config) => {
    const played = playRun(config, catalog, bots.sharp, { until: "midPick" })
    return played.state.phase === "midPick" ? played : null
  })
  await openRun(page, run)
  const list = page.locator(".team-list")
  await list.evaluate((node) => node.scrollTo(0, node.scrollHeight))
  const [row, fade] = await list.evaluate((node) => {
    const last = node.querySelector("li:last-child")?.getBoundingClientRect().bottom ?? Number.NaN
    const height = Number.parseFloat(getComputedStyle(node, "::after").height)
    const end = node.querySelector(".draft__list")?.getBoundingClientRect().bottom ?? Number.NaN
    return [last, end - height]
  })
  expect(row).toBeLessThanOrEqual(fade)
})
