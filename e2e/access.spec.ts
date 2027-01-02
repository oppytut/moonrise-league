import { readFileSync } from "node:fs"
import { type Action, type Catalog, findPlayer, legal, ME, type Mode, type RunState, replay } from "@moonrise/engine"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { PRODUCT_NAME } from "../apps/web/src/brand.ts"
import { broadcastCopy } from "../apps/web/src/copy/id/broadcast.ts"
import { result as resultCopy } from "../apps/web/src/copy/id/result.ts"
import { season as copy } from "../apps/web/src/copy/id/season.ts"
import { shell } from "../apps/web/src/copy/id/shell.ts"
import { type BotName, bots, configFor, type PlayedRun, playRun } from "../packages/engine/balance/bots.ts"

const RUN_KEY = "moonrise.v1.run"
const SLOT_COUNT = 6
const TAB_LIMIT = 40

const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true })
const dialog = (page: Page) => page.getByRole("dialog")
const between = (page: Page) => page.locator('[data-view="between"]')
const midView = (page: Page) => page.locator('[data-view="mid"]')
const broadcast = (page: Page) => page.getByRole("region", { name: broadcastCopy.screen })
const verdict = (page: Page) => page.locator(".result > .season .verdict__league")
const listedPlayers = (page: Page) => page.locator(".draft__list button.player-row:enabled")
const spinButton = (page: Page) => button(page, /^Putar (roda|pelatih)$/)
const isFocused = (target: Locator) => target.evaluate((element) => element === document.activeElement)

async function stateOf(page: Page): Promise<RunState> {
  const { config, actions } = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)
  return replay(config, actions, catalog)
}

const plays = (actions: readonly Action[]) => actions.filter(({ t }) => t === "play").length
const hasAdvice = (state: RunState) =>
  state.phase === "between" && legal(state, catalog).swaps.some(({ gain10 }) => gain10 > 0)
const isOut = (state: RunState) => state.stage === "p1" && (state.league[ME]?.[0] ?? 0) > 6

/** A player of the offered team whose own role is taken, so the draft has to ask for the slot. */
const clash = (state: RunState) =>
  legal(state, catalog)
    .options.filter(({ blocked }) => blocked === null)
    .map(({ playerId }) => findPlayer(catalog, playerId))
    .find(({ role }) => state.phase === "pick" && state.slots[role] !== null)

function reach(mode: Mode, bot: BotName, goal: (state: RunState) => boolean): PlayedRun {
  for (let i = 0; i < 400; i++) {
    const run = playRun(configFor(mode, `access-${i}`, catalog), catalog, bots[bot], { until: goal })
    if (goal(run.state)) return run
  }
  throw new Error("no seed reaches the goal")
}

/** Opens a screen on a device that holds this run; the newest `unwatched` stages still have to be shown. */
async function open(page: Page, hash: string, run?: PlayedRun, unwatched = 0) {
  await page.emulateMedia({ reducedMotion: "reduce" })
  if (run) {
    const { config, actions } = run
    const saved = { v: 1, savedAt: Date.now(), config, actions, name: "Tari", watched: plays(actions) - unwatched }
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
      RUN_KEY,
      JSON.stringify(saved),
    ] as const)
  }
  await page.goto(`/${hash}`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByRole("status").filter({ hasText: /^(Memuat|Membuka)/ })).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
}

/** What a screen, or the modal dialog on top of it, does wrong for people who cannot use a mouse or see it well. */
async function faultsOf(page: Page): Promise<readonly string[]> {
  const nameless =
    /^\s*- (button|link|textbox|searchbox|combobox|listbox|checkbox|tab|tablist|tabpanel|dialog)(?=$|:| \[)/
  const tree = (await page.locator("body").ariaSnapshot()).split("\n")
  const layout = await page.evaluate(() => {
    const faults: string[] = []
    const visible = (selector: string, root: ParentNode = document) =>
      [...root.querySelectorAll<HTMLElement>(selector)].filter(
        (node) => node.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().width > 1,
      )
    if (visible("main").length !== 1) faults.push(`${visible("main").length} main elements`)
    if (visible("h1").length !== 1) faults.push(`${visible("h1").length} main headings`)
    if (document.title.trim() === "") faults.push("no page title")
    const layer = document.querySelector("dialog:modal") ?? document
    for (const node of visible("button, a[href], input, select, textarea, [role=tab]", layer)) {
      const target = (node instanceof HTMLInputElement && node.closest("label")) || node
      const { width, height } = target.getBoundingClientRect()
      const isInlineLink = node.matches("a") && getComputedStyle(node).display === "inline"
      if (!isInlineLink && (width < 43.5 || height < 43.5))
        faults.push(`small target: ${node.className} "${node.textContent}" ${width.toFixed(1)}x${height.toFixed(1)}`)
    }
    return faults
  })
  return [...tree.filter((line) => nameless.test(line)).map((line) => `no name: ${line.trim()}`), ...layout]
}

/** Walks the screen with Tab and reports every stop whose focus cannot be seen or that leaves an open modal. */
async function focusFaults(page: Page): Promise<readonly string[]> {
  const faults: string[] = []
  let stops = 0
  await page.evaluate(() => Object.assign(window, { seenStops: new Set<Element>() }))
  for (let presses = 0; presses < TAB_LIMIT; presses++) {
    await page.keyboard.press("Tab")
    const stop = await page.evaluate(() => {
      const node = document.activeElement
      const seen: unknown = Reflect.get(window, "seenStops")
      if (!node || node === document.body) return "outside the page"
      if (!(seen instanceof Set)) throw new Error("the walk was not started")
      if (seen.has(node)) return "around"
      seen.add(node)
      const label = `${node.tagName}.${node.className} "${node.textContent?.slice(0, 30)}"`
      const modal = document.querySelector("dialog:modal")
      if (modal && !modal.contains(node)) return `focus left the dialog: ${label}`
      const box = node.getBoundingClientRect()
      const isOnTop = [0.1, 0.5, 0.9].some((part) => {
        const top = document.elementFromPoint(box.left + box.width * part, box.top + box.height * part)
        return top !== null && node.contains(top)
      })
      if (!isOnTop) return `focus out of sight: ${label}`
      const field = node.matches("input") ? node.parentElement : null
      const hasRing = [node, ...node.children, ...(field ? [field] : [])].some((part) => {
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(part)
        return outlineStyle === "solid" && Number.parseFloat(outlineWidth) >= 2 && outlineColor === "rgb(245, 214, 123)"
      })
      return hasRing ? "seen" : `no focus ring: ${label}`
    })
    if (stop === "around") break
    if (stop === "outside the page") continue
    stops++
    if (stop !== "seen") faults.push(stop)
  }
  return stops > 0 ? faults : ["the keyboard reaches nothing"]
}

async function expectAccessible(page: Page, where: string) {
  expect([...(await faultsOf(page)), ...(await focusFaults(page))], where).toEqual([])
}

test("the checks themselves find a planted fault of every kind", async ({ page }) => {
  await page.setContent(`<style>* { outline: none } button { width: 60px; height: 60px }</style>
    <h1>a</h1><button></button><button style="height: 20px">small</button><input>`)
  expect(await faultsOf(page)).toEqual([
    "no name: - button",
    "no name: - textbox",
    "0 main elements",
    "no page title",
    'small target:  "small" 60.0x20.0',
    expect.stringContaining("small target:"),
  ])
  expect(await focusFaults(page)).toEqual(Array.from({ length: 3 }, () => expect.stringContaining("no focus ring")))
})

test("home, the rules and the about page", async ({ page }) => {
  const screens = {
    "": PRODUCT_NAME,
    "#/cara-main": "Cara main",
    "#/tentang": "Tentang",
    "#/hasil": resultCopy.title,
    "#/latihan": "Latihan",
  }
  for (const [hash, title] of Object.entries(screens)) {
    await open(page, hash)
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible()
    await expectAccessible(page, title)
  }
})

test("home with a saved season", async ({ page }) => {
  await open(
    page,
    "",
    reach("normal", "clue", ({ phase }) => phase === "pick"),
  )
  await expect(button(page, "Lanjutkan")).toBeEnabled()
  await expectAccessible(page, "resume card")
})

for (const phase of ["spin", "pick", "coachTake", "ready"] as const) {
  test(`the draft in the phase ${phase}`, async ({ page }) => {
    await open(
      page,
      "#/draft",
      reach("hard", "sharp", (state) => state.phase === phase),
    )
    await expectAccessible(page, phase)
  })
}

const emptyPractice = () => reach("practice", "clue", ({ phase }) => phase === "build")
const fullPractice = () => reach("practice", "clue", ({ coachId }) => coachId !== null)

for (const run of [emptyPractice, fullPractice]) {
  test(`Practice: ${run.name}`, async ({ page }) => {
    await open(page, "#/latihan", run())
    await expect(page.locator(".practice-slot")).toHaveCount(SLOT_COUNT + 1)
    await expectAccessible(page, run.name)
  })
}

test("the focus in Practice never hides under the action bar, also at 200% text", async ({ page }) => {
  await open(page, "#/latihan", emptyPractice())
  await expect(page.locator(".practice-slot")).toHaveCount(SLOT_COUNT + 1)
  await page.addStyleTag({ content: "html { font-size: 200% }" })
  expect(await focusFaults(page)).toEqual([])
})

test("a screen whose code cannot be loaded", async ({ page }) => {
  await page.route(/\/assets\/how-[^/]*\.js$/, (route) => route.abort())
  await open(page, "#/cara-main")
  await expect(page.getByRole("heading", { level: 1, name: shell.failed.title })).toBeVisible()
  await expectAccessible(page, "failed screen")
})

const SEASON_VIEWS: Readonly<Record<string, () => PlayedRun>> = {
  "a week": () => reach("normal", "clue", (state) => state.stage === "w3" && !hasAdvice(state)),
  "the mid-season offer": () => reach("hard", "random", ({ phase }) => phase === "midOffer"),
  "the mid-season list": () => reach("hard", "sharp", ({ phase }) => phase === "midPick"),
  "the end of the road": () => reach("normal", "random", isOut),
  "the playoffs": () => reach("normal", "clue", (state) => state.stage === "p2" && !isOut(state) && !hasAdvice(state)),
}

for (const [name, run] of Object.entries(SEASON_VIEWS)) {
  test(`the season: ${name}`, async ({ page }) => {
    await open(page, "#/musim", run())
    await expect(page.locator("[data-view]")).toBeVisible()
    await expectAccessible(page, name)
    for (const tab of await page.getByRole("tab").all()) {
      await tab.click()
      await expectAccessible(page, `${name}, ${await tab.innerText()}`)
    }
  })
}

test("the broadcast with every tab", async ({ page }) => {
  await open(
    page,
    "#/musim",
    reach("normal", "clue", ({ stage }) => stage === "w3"),
    1,
  )
  await button(page, broadcastCopy.pause).click()
  for (const tab of await page.getByRole("tab").all()) {
    await tab.click()
    await expectAccessible(page, `broadcast, ${await tab.innerText()}`)
  }
  await button(page, broadcastCopy.skip).click()
  await expect(button(page, broadcastCopy.continue)).toBeVisible()
  await expectAccessible(page, "broadcast, end")
})

test("the result with every tab", async ({ page }) => {
  await open(
    page,
    "#/hasil",
    reach("normal", "clue", ({ phase }) => phase === "done"),
  )
  await expect(verdict(page)).toBeVisible()
  for (const tab of await page.getByRole("tab").all()) {
    await tab.click()
    await expectAccessible(page, `result, ${await tab.innerText()}`)
  }
})

interface DialogCase {
  readonly name: string
  readonly hash: string
  readonly run: () => PlayedRun
  readonly opener: (page: Page, state: RunState) => Locator
}

const advised = () => reach("normal", "clue", (state) => state.stage === "w3" && hasAdvice(state))

const DIALOGS: readonly DialogCase[] = [
  {
    name: "a new season over a saved one",
    hash: "",
    run: () => reach("normal", "clue", ({ phase }) => phase === "pick"),
    opener: (page) => page.getByRole("button", { name: /^Sulit/ }),
  },
  {
    name: "league and team",
    hash: "#/draft",
    run: () => reach("normal", "clue", ({ phase }) => phase === "spin"),
    opener: (page) => button(page, /^Ganti: .*tim yang digantikan/),
  },
  {
    name: "the slot of a drafted player",
    hash: "#/draft",
    run: () => reach("normal", "clue", (state) => clash(state) !== undefined),
    opener: (page, state) => listedPlayers(page).filter({ hasText: clash(state)?.name ?? "" }),
  },
  {
    name: "the players of Practice",
    hash: "#/latihan",
    run: emptyPractice,
    opener: (page) => page.locator('.practice-slot[data-slot="MID"]'),
  },
  {
    name: "the coaches of Practice",
    hash: "#/latihan",
    run: fullPractice,
    opener: (page) => page.locator('.practice-slot[data-slot="COACH"]'),
  },
  {
    name: "the OVR of the next stage",
    hash: "#/musim",
    run: () => reach("normal", "clue", (state) => state.stage === "w3" && !hasAdvice(state)),
    opener: (page) => button(page, /^OVR \d+,\d/),
  },
  { name: "the advice to swap", hash: "#/musim", run: advised, opener: (page) => button(page, copy.lineup.advice) },
  {
    name: "who leaves in the middle of the season",
    hash: "#/musim",
    run: () => reach("hard", "sharp", ({ phase }) => phase === "midPick"),
    opener: (page) => listedPlayers(page).first(),
  },
]

/** Escape, and the moment in which React hears of it: up to a frame after the dialog is gone, and a key before is lost. */
async function pressEscape(page: Page) {
  const closed = () => page.evaluate(() => Number(document.documentElement.dataset.closed ?? 0))
  const before = await closed()
  await page.keyboard.press("Escape")
  await expect(dialog(page)).toBeHidden()
  await expect.poll(closed).toBeGreaterThan(before)
}

for (const { name, hash, run, opener } of DIALOGS) {
  test(`the dialog about ${name} keeps the focus and gives it back`, async ({ page }) => {
    await page.addInitScript(() => {
      let count = 0
      addEventListener("close", () => document.documentElement.setAttribute("data-closed", `${++count}`), true)
    })
    const played = run()
    await open(page, hash, played)
    const target = opener(page, played.state)
    if (run === advised) {
      await expect(dialog(page)).toBeVisible()
      await pressEscape(page)
    }
    await expect(target).toBeEnabled()
    await target.focus()

    await page.keyboard.press("Enter")
    await expect(dialog(page)).toBeVisible()
    expect(await dialog(page).evaluate((element) => element.contains(document.activeElement))).toBe(true)
    await expectAccessible(page, name)
    await pressEscape(page)
    await expect(target).toBeFocused()

    await page.keyboard.press("Enter")
    await button(page, "Tutup").focus()
    await page.keyboard.press("Enter")
    await expect(dialog(page)).toBeHidden()
    await expect(target).toBeFocused()
  })
}
test("the explanation of a number is reached with Tab and gives the focus back", async ({ page }) => {
  await open(
    page,
    "#/draft",
    reach("hard", "sharp", ({ phase }) => phase === "ready"),
  )
  const chip = button(page, /^OVR/)
  await chip.focus()
  await page.keyboard.press("Enter")
  await expect(dialog(page)).toBeVisible()
  expect(await faultsOf(page)).toEqual([])
  await page.keyboard.press("Tab")
  await expect(dialog(page).getByRole("button", { name: "Tutup" })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(dialog(page)).toBeHidden()
  await expect(chip).toBeFocused()
})

type Press = (page: Page, target: Locator) => Promise<void>

const withKeyboard: Press = async (page, target) => {
  await expect(target).toBeEnabled()
  for (let presses = 0; presses < 80; presses++) {
    if (await isFocused(target)) return page.keyboard.press("Enter")
    await page.keyboard.press("Tab")
  }
  throw new Error(`the keyboard never reached ${target}`)
}
const withPointer: Press = (_, target) => target.click()

async function draftTeam(page: Page, press: Press) {
  const sheet = page.getByRole("dialog", { name: /main di mana\?$/ })
  for (let pick = 0; pick < SLOT_COUNT; pick++) {
    await press(page, spinButton(page))
    await expect(page.locator(".panel__head h2")).toBeFocused()
    await press(page, listedPlayers(page).first())
    await expect(sheet.or(spinButton(page))).toBeVisible()
    if (await sheet.isVisible()) await press(page, sheet.locator(".slot-sheet__slot").first())
    await expect(spinButton(page)).toBeFocused()
  }
  await press(page, spinButton(page))
  await press(page, button(page, "Ambil pelatih"))
  await press(page, button(page, "Mulai musim"))
}

async function watchStage(page: Page, press: Press) {
  await press(page, button(page, /^(Mainkan |Lihat tahap ini)/))
  await expect(broadcast(page)).toBeVisible()
  const next = broadcast(page).getByRole("button", { name: broadcastCopy.continue, exact: true })
  const skip = broadcast(page).getByRole("button", { name: broadcastCopy.skip, exact: true })
  await press(page, skip.or(next))
  await expect(next.or(between(page)).or(midView(page)).or(verdict(page))).toBeVisible()
  if (await next.isVisible()) await press(page, next)
  await expect(broadcast(page)).toHaveCount(0)
}

/** Plays every stage; an advice is kept as it is and a mid-season offer is skipped. */
async function playSeason(page: Page, press: Press) {
  for (let turn = 0; turn < 30; turn++) {
    await expect(between(page).or(midView(page)).or(verdict(page))).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("main") !== null)).toBe(true)
    if (await verdict(page).isVisible()) return
    if (await midView(page).isVisible()) {
      await press(page, button(page, copy.mid.skip))
      await expect(between(page)).toBeVisible()
    }
    const summary = button(page, copy.out.action)
    if (await summary.isVisible()) {
      await press(page, summary)
      await expect(verdict(page)).toBeVisible()
      return
    }
    if (hasAdvice(await stateOf(page))) {
      await press(page, button(page, copy.swap.keep))
      await expect(dialog(page)).toBeHidden()
    }
    await watchStage(page, press)
  }
  throw new Error("the season never ended")
}

test("a whole season with the keyboard alone", async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto("/")
  await withKeyboard(page, page.getByRole("button", { name: /^Normal/ }))
  await draftTeam(page, withKeyboard)
  await expect(page).toHaveURL(/#\/musim$/)
  await playSeason(page, withKeyboard)
  await expect(page).toHaveURL(/#\/hasil$/)
  expect((await stateOf(page)).phase).toBe("done")
  await withKeyboard(page, button(page, resultCopy.again))
  await expect(spinButton(page)).toBeVisible()
})

test("a whole season with reduced motion moves nothing", async ({ page }) => {
  test.setTimeout(180_000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.addInitScript(() => {
    const moved = new Set<string>()
    Object.assign(window, { moved })
    for (const type of ["animationstart", "transitionrun"])
      addEventListener(
        type,
        ({ target }) => {
          if (!(target instanceof Element)) return
          // An animation of 0 ms still reports a start, and nothing moves.
          const { animationDuration, transitionDuration } = getComputedStyle(target)
          const durations = type === "animationstart" ? animationDuration : transitionDuration
          if (/[1-9]/.test(durations)) moved.add(`${type} ${target.getAttribute("class")}`)
        },
        true,
      )
  })
  const moved = () =>
    page.evaluate(() => {
      const names: unknown = Reflect.get(window, "moved")
      return names instanceof Set ? [...names].map(String) : ["nothing was recorded"]
    })
  await page.goto("/")
  await page.getByRole("button", { name: /^Sulit/ }).click()
  await draftTeam(page, withPointer)
  await playSeason(page, withPointer)
  await button(page, resultCopy.again).click()
  await spinButton(page).click()
  await expect(listedPlayers(page).first()).toBeVisible()
  expect(await moved()).toEqual([])

  await page.emulateMedia({ reducedMotion: "no-preference" })
  await listedPlayers(page).first().click()
  await spinButton(page).click()
  await expect.poll(moved).not.toEqual([])
})
