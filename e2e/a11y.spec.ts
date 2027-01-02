import { readFileSync } from "node:fs"
import AxeBuilder from "@axe-core/playwright"
import { type Catalog, legal, ME, type Mode } from "@moonrise/engine"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { broadcastCopy } from "../apps/web/src/copy/id/broadcast.ts"
import { season as seasonCopy } from "../apps/web/src/copy/id/season.ts"
import { type BotName, bots, configFor, type PlayedRun, playRun } from "../packages/engine/balance/bots.ts"

const RUN_KEY = "moonrise.v1.run"
const catalog: Catalog = JSON.parse(
  readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"),
)

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true })
const listedPlayers = (page: Page) => page.locator(".draft__list button.player-row:enabled")
const broadcast = (page: Page) => page.getByRole("region", { name: broadcastCopy.screen })
const verdict = (page: Page) => page.locator(".result > .season .verdict__league")

const plays = (actions: readonly { t: string }[]) => actions.filter(({ t }) => t === "play").length

function reach(mode: Mode, bot: BotName, goal: (state: PlayedRun["state"]) => boolean): PlayedRun {
  for (let i = 0; i < 400; i++) {
    const run = playRun(configFor(mode, `a11y-${i}`, catalog), catalog, bots[bot], { until: goal })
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

async function expectNoViolations(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze()
  const found = violations.map(
    (v) => `${v.id} (${v.impact ?? "none"}): ${v.help} [${v.nodes.map((n) => n.target.join(" ")).join(", ")}]`,
  )
  expect(found, where).toEqual([])
}

test("the scanner itself finds a planted fault", async ({ page }) => {
  await page.setContent(`<html lang="id"><head><title>t</title></head><body>
    <main><h1>Judul</h1><button></button><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></main></body></html>`)
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()
  expect(violations.map((v) => v.id)).toEqual(expect.arrayContaining(["button-name", "image-alt"]))
})

test("home, the rules and the about page", async ({ page }) => {
  for (const [hash, name] of [
    ["", "home"],
    ["#/cara-main", "cara main"],
    ["#/tentang", "tentang"],
    ["#/hasil", "hasil kosong"],
  ] as const) {
    await open(page, hash)
    await expectNoViolations(page, name)
  }
})

test("home with a saved season", async ({ page }) => {
  await open(
    page,
    "",
    reach("normal", "clue", ({ phase }) => phase === "pick"),
  )
  await expect(button(page, "Lanjutkan")).toBeEnabled()
  await expectNoViolations(page, "home with resume")
})

for (const phase of ["spin", "pick", "coachTake", "ready"] as const) {
  test(`the draft in the phase ${phase}`, async ({ page }) => {
    await open(
      page,
      "#/draft",
      reach("hard", "sharp", (state) => state.phase === phase),
    )
    await expectNoViolations(page, `draft ${phase}`)
  })
}

const emptyPractice = () => reach("practice", "clue", ({ phase }) => phase === "build")
const fullPractice = () => reach("practice", "clue", ({ coachId }) => coachId !== null)

for (const [name, run] of [
  ["practice empty", emptyPractice],
  ["practice full", fullPractice],
] as const) {
  test(name, async ({ page }) => {
    await open(page, "#/latihan", run())
    await expect(page.locator(".practice-slot")).toHaveCount(7)
    await expectNoViolations(page, name)
  })
}

const hasAdvice = (state: PlayedRun["state"]) =>
  state.phase === "between" && legal(state, catalog).swaps.some(({ gain10 }) => gain10 > 0)
const isOut = (state: PlayedRun["state"]) => state.stage === "p1" && (state.league[ME]?.[0] ?? 0) > 6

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
    await expectNoViolations(page, `season ${name}`)
    for (const tab of await page.getByRole("tab").all()) {
      await tab.click()
      await expectNoViolations(page, `season ${name}, ${await tab.innerText()}`)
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
  await expect(broadcast(page)).toBeVisible()
  await button(page, broadcastCopy.pause).click()
  for (const tab of await page.getByRole("tab").all()) {
    await tab.click()
    await expectNoViolations(page, `broadcast, ${await tab.innerText()}`)
  }
  await button(page, broadcastCopy.skip).click()
  await expect(button(page, broadcastCopy.continue)).toBeVisible()
  await expectNoViolations(page, "broadcast, end")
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
    await expectNoViolations(page, `result, ${await tab.innerText()}`)
  }
})

interface DialogCase {
  readonly name: string
  readonly hash: string
  readonly run: () => PlayedRun
  readonly opener: (page: Page, run: PlayedRun) => Locator
}

const DIALOGS: readonly DialogCase[] = [
  {
    name: "league and team",
    hash: "#/draft",
    run: () => reach("normal", "clue", ({ phase }) => phase === "spin"),
    opener: (page) => button(page, /^Ganti: .*tim yang digantikan/),
  },
  {
    name: "the players of Practice",
    hash: "#/latihan",
    run: emptyPractice,
    opener: (page) => page.locator('.practice-slot[data-slot="MID"]'),
  },
  {
    name: "the OVR of the next stage",
    hash: "#/musim",
    run: () => reach("normal", "clue", (state) => state.stage === "w3" && !hasAdvice(state)),
    opener: (page) => button(page, /^OVR \d+,\d/),
  },
  {
    name: "the advice to swap",
    hash: "#/musim",
    run: () => reach("normal", "clue", (state) => state.stage === "w3" && hasAdvice(state)),
    opener: (page) => button(page, seasonCopy.lineup.advice),
  },
  {
    name: "who leaves in the middle of the season",
    hash: "#/musim",
    run: () => reach("hard", "sharp", ({ phase }) => phase === "midPick"),
    opener: (page) => listedPlayers(page).first(),
  },
]

for (const { name, hash, run, opener } of DIALOGS) {
  test(`the dialog about ${name}`, async ({ page }) => {
    const played = run()
    await open(page, hash, played)
    const target = opener(page, played)
    if (name === "the advice to swap") {
      await expect(page.getByRole("dialog")).toBeVisible()
    } else {
      await target.click()
      await expect(page.getByRole("dialog")).toBeVisible()
    }
    await expectNoViolations(page, `dialog ${name}`)
  })
}
