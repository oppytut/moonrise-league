import { expect, test } from "@playwright/test"
import { PRODUCT_NAME } from "../apps/web/src/brand.ts"
import { shell } from "../apps/web/src/copy/id/shell.ts"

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
