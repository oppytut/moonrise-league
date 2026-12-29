import { digest } from "@moonrise/engine"
import { expect, test } from "@playwright/test"

test("the browser and Node agree", async ({ page }) => {
  await page.goto(`http://localhost:${Number(process.env.E2E_PORT ?? 4173) + 1000}`)
  await expect(page.locator("output")).toHaveText(digest({ b: 1, a: [2, "x"], c: null }))
})
