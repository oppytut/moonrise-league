import { expect, test } from "@playwright/test"

const origin = `http://localhost:${process.env.E2E_PORT ?? 4173}`

// Holds for every version of the app, so later work never has to change it.
test("starts without errors, without foreign requests and without sideways scrolling", async ({ page }) => {
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(`error: ${error.message}`))
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`)
  })
  page.on("request", (request) => {
    const url = request.url()
    if (!url.startsWith(origin) && !url.startsWith("data:")) problems.push(`foreign request: ${url}`)
  })
  await page.goto("/")
  await expect(page.getByRole("main")).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(problems).toEqual([])
})
