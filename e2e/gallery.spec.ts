import { expect, test } from "@playwright/test"

test("a demo added by another todo is reachable in the e2e build", async ({ page }) => {
  await page.goto("/#/dev-ui/broadcast")
  await expect(page.getByText("broadcast demo")).toBeVisible()
})
