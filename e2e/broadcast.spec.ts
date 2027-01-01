import { readFileSync } from "node:fs"
import type { Standing } from "@moonrise/engine"
import { expect, type Page, test } from "@playwright/test"
import { broadcastCopy as copy } from "../apps/web/src/copy/id/broadcast.ts"

interface Game {
  readonly winner: 0 | 1
  readonly events: readonly { readonly k: string; readonly side: 0 | 1 }[]
}
interface Series {
  readonly winner: 0 | 1
  readonly teamIds: readonly [string, string]
  readonly games: readonly Game[]
}

interface Row {
  readonly teamId: string
  readonly won: number
  readonly decidedBy: Standing["decidedBy"]
}

const fixture: {
  readonly series: Series
  readonly earlier: { readonly series: Series }
  readonly table: { readonly before: readonly Row[]; readonly after: readonly Row[] }
  readonly names: { readonly teams: Readonly<Record<string, { readonly name: string }>> }
} = JSON.parse(readFileSync(new URL("../apps/web/src/broadcast/fixture.json", import.meta.url), "utf8"))

const mine = fixture.series.teamIds[0] === "me" ? 0 : 1
const theirs = mine === 0 ? 1 : 0

function killsOf(game: Game, side: 0 | 1): number {
  return game.events.filter((event) => event.k === "kill" && event.side === side).length
}

const lastGame = fixture.series.games.at(-1)
if (!lastGame) throw new Error("the fixture series has no games")
const finalKills = `${killsOf(lastGame, mine)}–${killsOf(lastGame, theirs)}`
const winnerIsMine = ({ teamIds, winner }: Series) => teamIds[winner] === "me"
const winsOf = (side: 0 | 1) => fixture.series.games.filter((game) => game.winner === side).length
const finalSeries = `${winsOf(mine)}–${winsOf(theirs)}`

const screen = (page: Page) => page.getByRole("region", { name: "Siaran pertandingan" })
const kills = (page: Page) => page.getByTestId("kills")
const clock = (page: Page) => page.getByTestId("clock")
const isLaptop = () => test.info().project.name === "laptop"

async function seconds(page: Page): Promise<number> {
  const [minutes, rest] = ((await clock(page).textContent()) ?? "").split(":").map(Number)
  return (minutes ?? Number.NaN) * 60 + (rest ?? Number.NaN)
}

async function open(page: Page, query = "", hasFakeClock = false) {
  await page.goto(`/${query}#/dev-ui/broadcast`)
  // Suspense waits on timers, which only move when a fake clock is run; loading the code takes real time.
  if (hasFakeClock) {
    await expect(async () => {
      await page.clock.runFor(50)
      expect(await screen(page).isVisible()).toBe(true)
    }).toPass({ intervals: [20], timeout: 20_000 })
  }
  await expect(screen(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** Opens with a fake clock, so a whole series runs in seconds and always the same way. */
async function openWithClock(page: Page, query = "") {
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  await open(page, query, true)
}

async function runUntil(page: Page, done: () => Promise<boolean>, stepMs = 250, limitMs = 400_000) {
  for (let passed = 0; passed <= limitMs; passed += stepMs) {
    if (await done()) return
    await page.clock.runFor(stepMs)
  }
  throw new Error(`condition not reached in ${limitMs} ms of broadcast time`)
}

const kind = (page: Page) => screen(page).getAttribute("data-kind")

async function capture(page: Page, name: string) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    animations: "disabled",
  })
}

const scrollOverflow = (page: Page) =>
  page.evaluate(() => {
    const demo = document.querySelector(".bc-demo")
    return {
      pageY: document.documentElement.scrollHeight - innerHeight,
      pageX: document.documentElement.scrollWidth - innerWidth,
      screenY: demo ? demo.scrollHeight - demo.clientHeight : Number.NaN,
      screenX: demo ? demo.scrollWidth - demo.clientWidth : Number.NaN,
    }
  })

const NO_OVERFLOW = { pageY: 0, pageX: 0, screenY: 0, screenX: 0 }

/** Visible text and controls that leave their box, leave the screen or cover each other. */
const layoutFaults = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector(".bc-demo")
    if (!root) return ["no demo"]
    const faults: string[] = []
    const visible = [...root.querySelectorAll<HTMLElement>("button, p, h1, h2, li, .bc-map, .bc-roster")].filter(
      (node) => !node.closest(".visually-hidden, .bc-card, .bc-banner") && node.getBoundingClientRect().width > 1,
    )
    const label = (node: Element) => `${node.tagName}.${node.className} "${node.textContent?.slice(0, 24)}"`
    for (const node of visible) {
      const box = node.getBoundingClientRect()
      if (box.right > innerWidth + 0.5 || box.left < -0.5 || box.bottom > innerHeight + 0.5)
        faults.push(`off screen: ${label(node)}`)
      if (node.scrollWidth > node.clientWidth + 1 && !node.matches(".bc-map")) faults.push(`too wide: ${label(node)}`)
    }
    const blocks = [...root.querySelectorAll(".bc > *, .bc-match > *, .bc-controls > *")]
      .map((node) => ({ node, box: node.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 1)
    for (const [i, a] of blocks.entries()) {
      for (const b of blocks.slice(i + 1)) {
        if (a.node.contains(b.node) || b.node.contains(a.node)) continue
        const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
        if (x > 1 && y > 1) faults.push(`overlap: ${label(a.node)} and ${label(b.node)}`)
      }
    }
    return faults
  })

const markerBoxes = (page: Page) =>
  page.locator(".bc-marker").evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width } = node.getBoundingClientRect()
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, width }
    }),
  )

test("starts on screen, without scrolling, with a map and both rosters", async ({ page }) => {
  await openWithClock(page)
  await page.clock.runFor(500)
  await expect(kills(page)).toContainText("0–0")
  await expect(page.getByTestId("series-score")).toContainText("0–0")
  await expect(page.getByTestId("ticker")).toContainText("Game dimulai")
  await expect(page.locator(".bc-marker")).toHaveCount(10)
  await expect(page.getByText("Form pemain:")).toBeVisible()
  await expect(screen(page).getByText(copy.cohesion)).toBeVisible()
  expect(await scrollOverflow(page)).toEqual(NO_OVERFLOW)
  expect(await layoutFaults(page)).toEqual([])
  await capture(page, "start")
})

test("mid-fight: markers meet, a multi-kill banner shows and the score counts", async ({ page }) => {
  await openWithClock(page)
  await runUntil(page, async () => (await page.getByTestId("banner").count()) > 0, 50)
  await expect(page.getByTestId("banner")).toContainText("Beruntun")
  await expect(kills(page)).not.toContainText("0–0")
  expect(await layoutFaults(page)).toEqual([])
  await capture(page, "mid-fight")
})

for (const speed of [1, 2, 4]) {
  test(`at ${speed}x the series ends with the fixture score`, async ({ page }) => {
    await openWithClock(page)
    await page.getByRole("button", { name: `${speed}x` }).click()
    await runUntil(page, async () => (await kind(page)) === "done", 1000)
    await expect(kills(page)).toContainText(finalKills)
    await expect(page.getByTestId("series-score")).toContainText(finalSeries)
    await expect(page.locator(".bc-demo")).toHaveAttribute("data-shown", "1")
    await page.clock.runFor(3000)
    await expect(page.locator(".bc-demo")).toHaveAttribute("data-shown", "1")
    if (speed === 4) {
      expect(await scrollOverflow(page)).toEqual(NO_OVERFLOW)
      await capture(page, "end")
    }
  })
}

test("skip jumps to the fixture score and reports the stage once", async ({ page }) => {
  await openWithClock(page)
  await page.clock.runFor(2000)
  await page.getByRole("button", { name: "Lewati" }).click()
  await page.clock.runFor(200)
  await expect(kills(page)).toContainText(finalKills)
  await expect(page.getByTestId("series-score")).toContainText(finalSeries)
  await expect(page.getByTestId("card")).toContainText("menang seri")
  await expect(page.getByTestId("banner")).toHaveCount(0)
  await expect(page.locator(".bc-demo")).toHaveAttribute("data-shown", "1")
  await capture(page, "skipped")
  await page.getByRole("button", { name: "Lanjut", exact: true }).click()
  await page.clock.runFor(100)
  await expect(kills(page)).toContainText("0–0")
})

test("a pause between games can be skipped", async ({ page }) => {
  await openWithClock(page)
  await page.getByRole("button", { name: "4x" }).click()
  await runUntil(page, async () => (await kind(page)) === "pause", 250)
  await expect(page.getByTestId("card")).toContainText("Game 1 milik")
  await expect(page.getByTestId("card")).toContainText("MVP")
  await capture(page, "pause")
  await page.getByRole("button", { name: "Lanjut game 2" }).click()
  await page.clock.runFor(200)
  expect(await kind(page)).toBe("game")
  await expect(screen(page).getByRole("heading", { level: 1 })).toContainText("Game 2")
})

test("a kill banner stays at least 1.2 s at 4x", async ({ page }) => {
  await openWithClock(page)
  await page.getByRole("button", { name: "4x" }).click()
  await runUntil(page, async () => (await page.getByTestId("banner").count()) > 0, 16)
  await page.clock.runFor(1150)
  await expect(page.getByTestId("banner")).toHaveCount(1)
})

test("highlights show the easy series as a result card for 1.2 s", async ({ page }) => {
  await openWithClock(page, "?pekan")
  await page.clock.runFor(100)
  await expect(page.getByTestId("card")).toContainText("Hasil singkat")
  await expect(page.getByTestId("card")).toContainText(copy.quickResultNote)
  await expect(page.getByRole("button", { name: "Sorotan" })).toHaveAttribute("title", copy.highlightsHint)
  await expect(page.locator(".bc-ticker")).toHaveAttribute("data-mine", String(winnerIsMine(fixture.earlier.series)))
  await capture(page, "result-card")
  await page.clock.runFor(900)
  expect(await kind(page)).toBe("card")
  await page.clock.runFor(500)
  expect(await kind(page)).toBe("game")
  await expect(screen(page).getByRole("heading", { level: 1 })).toContainText("Laga 2/2")
})

test("without highlights the easy series is played too", async ({ page }) => {
  await openWithClock(page, "?pekan")
  await page.getByRole("button", { name: "Sorotan" }).click()
  await page.getByRole("button", { name: "Lewati" }).click()
  await page.clock.runFor(100)
  await expect(page.getByRole("button", { name: "Sorotan" })).toHaveAttribute("aria-pressed", "false")
})

test("after 10 s in a hidden tab the match continues where it was, without a burst", async ({ page }) => {
  await open(page)
  await page.waitForTimeout(3000)
  const setHidden = (hidden: boolean) =>
    page.evaluate(
      (value) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => value })
        document.dispatchEvent(new Event("visibilitychange"))
      },
      hidden ? "hidden" : "visible",
    )
  await setHidden(true)
  await page.waitForTimeout(100)
  const before = await seconds(page)
  await page.waitForTimeout(10_000)
  expect(await seconds(page)).toBe(before)
  await setHidden(false)
  await page.waitForTimeout(100)
  const after = await seconds(page)
  expect(after).toBeGreaterThan(before)
  expect(after - before).toBeLessThan(30)
})

test("a stalled page does not fast-forward when it wakes", async ({ page }) => {
  await open(page)
  await page.waitForTimeout(2000)
  const before = await seconds(page)
  await page.evaluate(() => {
    const end = performance.now() + 5000
    while (performance.now() < end);
  })
  await page.waitForTimeout(100)
  expect((await seconds(page)) - before).toBeLessThan(60)
})

test("markers glide with motion and jump between events without it", async ({ page }) => {
  // Between two jumps in reduced motion at least about a second of game time passes, so positions never
  // change in two adjacent 50 ms samples. Glide moves on sample after sample. No commentary text involved.
  const count = async () => {
    let moves = 0
    let chainedMoves = 0
    let previousPlaces = ""
    let previousMoved = false
    for (let frame = 0; frame < 80; frame++) {
      await page.clock.runFor(50)
      const places = JSON.stringify(await markerBoxes(page))
      const moved = frame > 0 && places !== previousPlaces
      if (moved) moves++
      if (moved && previousMoved) chainedMoves++
      previousPlaces = places
      previousMoved = moved
    }
    return { moves, chainedMoves }
  }
  await openWithClock(page)
  expect((await count()).chainedMoves).toBeGreaterThan(10)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await open(page, "", true)
  const reduced = await count()
  expect(reduced.moves).toBeGreaterThan(0)
  expect(reduced.chainedMoves).toBe(0)
})

test("the ticker speaks at most once every 3 s", async ({ page }) => {
  await openWithClock(page)
  await page.getByRole("button", { name: "4x" }).click()
  await expect(page.locator("[aria-live]")).toHaveCount(1)
  await page.evaluate(() => {
    const times: number[] = []
    Object.assign(window, { spokenTimes: times })
    const live = document.querySelector("[aria-live=polite]")
    if (live)
      new MutationObserver(() => times.push(performance.now())).observe(live, {
        childList: true,
        characterData: true,
        subtree: true,
      })
  })
  for (let i = 0; i < 100; i++) await page.clock.runFor(200)
  const times = await page.evaluate(() => (window as unknown as { spokenTimes: number[] }).spokenTimes)
  expect(times.length).toBeGreaterThan(3)
  expect(times.slice(1).filter((time, i) => time - (times[i] ?? 0) < 2990)).toEqual([])
})

test("tabs switch the panel, each scrolls by itself, and the page never scrolls", async ({ page }) => {
  await openWithClock(page)
  await page.getByRole("button", { name: "Lewati" }).click()
  await page.clock.runFor(100)
  const names = ["Klasemen", "Hasil lain", "Statistik", "Detail"]
  for (const name of names) {
    await page.getByRole("tab", { name }).click()
    await page.clock.runFor(100)
    await expect(page.getByRole("tabpanel", { name })).toBeVisible()
    if (name === "Detail") await expect(page.getByRole("tabpanel", { name })).toContainText(copy.highlightsExplain)
    expect(await scrollOverflow(page)).toEqual(NO_OVERFLOW)
    expect(await page.getByRole("tabpanel", { name }).evaluate((node) => getComputedStyle(node).overflowY)).toBe("auto")
    await capture(page, `tab-${name.toLowerCase().replace(" ", "-")}`)
  }
  await page.getByRole("tab", { name: "Klasemen" }).click()
  await expect(page.getByText("Batas playoff: 6 besar lolos")).toBeVisible()
  await expect(page.getByRole("tabpanel", { name: "Klasemen" })).toContainText(copy.recordNote)
  await expect(page.getByRole("tab", { name: "Peta" })).toHaveCount(isLaptop() ? 0 : 1)
  if (isLaptop()) await expect(page.getByTestId("map")).toBeVisible()
})

test("a tie-break is credited to the team that stands higher", async ({ page }) => {
  await openWithClock(page)
  const panel = page.getByRole("tabpanel", { name: "Klasemen" })
  const check = async (rows: readonly Row[]) => {
    const expected = rows.flatMap(({ teamId, won }, i) => {
      const below = rows[i + 1]
      if (!below || below.decidedBy === "wins") return []
      expect(won).toBe(below.won)
      return [[fixture.names.teams[teamId]?.name, copy.ahead(below.decidedBy)]]
    })
    expect(expected.length).toBeGreaterThan(0)
    const shown = await panel
      .locator("tbody th:has(.bc-table__reason)")
      .evaluateAll((cells) => cells.map((cell) => [cell.firstChild?.textContent, cell.lastChild?.textContent]))
    expect(shown).toEqual(expected)
  }
  await page.getByRole("tab", { name: "Klasemen" }).click()
  await expect(panel).toContainText(copy.tableBefore)
  await check(fixture.table.before)
  await page.getByRole("button", { name: "Lewati" }).click()
  await page.clock.runFor(100)
  await expect(panel).toContainText(copy.tableAfter)
  await check(fixture.table.after)
  const lastRow = panel.locator("tbody tr").last()
  if (isLaptop()) await expect(lastRow).toBeInViewport({ ratio: 1 })
})

test("a stage without my match shows the other results and counts as shown", async ({ page }) => {
  await openWithClock(page, "?libur")
  await expect(screen(page)).toContainText("Timmu tidak bertanding di tahap ini.")
  await expect(page.locator(".bc-demo")).toHaveAttribute("data-shown", "1")
  await expect(screen(page).getByRole("button", { name: "Lanjut" })).toBeVisible()
  expect(await scrollOverflow(page)).toEqual(NO_OVERFLOW)
  await capture(page, "no-match")
})

test("enlarged text scrolls the page instead of clipping or covering anything", async ({ page }) => {
  await openWithClock(page)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%"
  })
  await page.clock.runFor(500)
  const faults = await layoutFaults(page)
  expect(faults.filter((fault) => !fault.startsWith("off screen"))).toEqual([])
  const overflow = await scrollOverflow(page)
  expect([overflow.pageX, overflow.screenX]).toEqual([0, 0])
  await capture(page, "text200")
})

test("play, speed, skip and tabs work from the keyboard with a visible focus", async ({ page }) => {
  await openWithClock(page)
  const outline = () => page.evaluate(() => getComputedStyle(document.activeElement ?? document.body).outlineStyle)
  const press = async (name: string, role: "button" | "tab" = "button") => {
    const target = page.getByRole(role, { name, exact: true })
    for (let i = 0; i < 40 && !(await target.evaluate((node) => node === document.activeElement)); i++)
      await page.keyboard.press("Tab")
    await expect(target).toBeFocused()
    expect(await outline()).toBe("solid")
  }
  await press("Jeda")
  await page.keyboard.press("Enter")
  await page.clock.runFor(100)
  const paused = await seconds(page)
  await page.clock.runFor(2000)
  expect(await seconds(page)).toBe(paused)
  await press("2x")
  await page.keyboard.press("Space")
  await expect(page.getByRole("button", { name: "2x" })).toHaveAttribute("aria-pressed", "true")
  await press("Lewati")
  await press(isLaptop() ? "Klasemen" : "Peta", "tab")
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("tab", { name: isLaptop() ? "Hasil lain" : "Klasemen" })).toBeFocused()
  await capture(page, "focus")
})
