import { readFileSync } from "node:fs"
import { digest } from "@moonrise/engine"
import { expect, type Locator, type Page, test } from "@playwright/test"
import { ui } from "../apps/web/src/copy/id/ui.ts"
import { type CatalogFile, validateCatalog } from "../packages/data/src/index.ts"

const RUN_KEY = "moonrise.v1.run"
const TOUCH_TARGET = 44
const catalogRequest = /\/assets\/sample-[^/]*\.json$/

function parsed(text: string): CatalogFile {
  const result = validateCatalog(text)
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.catalog
}

const sample = parsed(readFileSync(new URL("../packages/data/catalogs/sample.json", import.meta.url), "utf8"))

/** Test only: the invented teams of the sample under the terms of a real catalog. No real data belongs here. */
const real = parsed(
  JSON.stringify({
    ...sample,
    version: "e2e-real",
    kind: "real",
    license: "CC-BY-SA-3.0",
    attribution: "Sumber rekaan untuk pengujian, bukan data asli.",
    teams: sample.teams.map((team) => ({ ...team, sourceUrl: `https://example.org/${team.id}` })),
  }),
)

const strengthLabel = new RegExp(`^(${Object.values(ui.strength).join("|")})$`)
const badge = (page: Page) => page.getByText("Data contoh", { exact: true })
const labelsIn = (part: Locator) => part.getByText(strengthLabel)

async function start(page: Page, mode: "Normal" | "Latihan") {
  await page.goto("/")
  await page.getByRole("button", { name: new RegExp(`^${mode}`) }).click()
}

async function capture(page: Page, name: string) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    animations: "disabled",
  })
}

const cases = [
  { name: "a real catalog has no badge and no label", kind: "real", catalog: real, badges: 0, isLabelled: false },
  {
    name: "the shipped sample has the badge and the labels",
    kind: "sample",
    catalog: sample,
    badges: 1,
    isLabelled: true,
  },
] as const

for (const { name, kind, catalog, badges, isLabelled } of cases) {
  test.describe(name, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" })
      if (kind === "real") await page.route(catalogRequest, (route) => route.fulfill({ json: catalog }))
    })

    test("on home and in the draft", async ({ page }) => {
      await page.goto("/")
      await expect(page.getByRole("button", { name: /^Normal/ })).toBeEnabled()
      await expect(badge(page)).toHaveCount(badges)
      await capture(page, `${kind}-home`)

      await start(page, "Normal")
      await page.getByRole("button", { name: "Putar roda" }).click()
      const rows = page.locator(".draft__list .player-row")
      await expect(rows.first()).toContainText(ui.hiddenRating)
      await expect(badge(page)).toHaveCount(badges)
      await expect(labelsIn(rows)).toHaveCount(isLabelled ? await rows.count() : 0)
      await capture(page, `${kind}-draft`)

      const saved: unknown = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), RUN_KEY)
      expect(saved).toMatchObject({ config: { catalogVersion: digest(catalog) } })
    })

    test("in the list and the slots of Practice", async ({ page }) => {
      await start(page, "Latihan")
      const slot = page.locator('.practice-slot[data-slot="EXP"]')
      await slot.click()
      const rows = page.getByRole("dialog").locator(".player-row")
      await expect(rows.first()).toContainText(ui.hiddenRating)
      await expect(labelsIn(rows)).toHaveCount(isLabelled ? await rows.count() : 0)
      await capture(page, `${kind}-practice-list`)

      await page.getByRole("dialog").locator("li:not([hidden]) > .player-row:enabled").first().click()

      await expect(slot).toContainText(ui.hiddenRating)
      await expect(labelsIn(slot)).toHaveCount(isLabelled ? 1 : 0)
      await expect(badge(page)).toHaveCount(badges)
      await capture(page, `${kind}-practice`)
    })

    test("and Tentang shows its license, linked sources and attribution", async ({ page }) => {
      const { license, attribution } = catalog
      if (!license || !attribution) throw new Error("the catalog names no license or attribution")
      await page.goto("/#/tentang")
      const credit = page.getByRole("heading", { name: "Data pemain dan tim" }).locator("..")
      await expect(credit).toContainText(`Lisensi data: ${license}.`)
      await expect(credit).toContainText(attribution)
      const licenseLink = credit.getByRole("link", { name: license, exact: true })
      await expect(licenseLink).toBeVisible()
      await expect(licenseLink).toHaveAttribute("href", /creativecommons\.org/)
      expect((await licenseLink.boundingBox())?.height).toBeGreaterThanOrEqual(TOUCH_TARGET)
      await expect(credit.getByRole("link", { name: "Buka berkas data (JSON)" })).toHaveAttribute(
        "href",
        /\/assets\/sample-[^/]*\.json$/,
      )
      await credit.scrollIntoViewIfNeeded()
      await capture(page, `${kind}-about`)
    })
  })
}
