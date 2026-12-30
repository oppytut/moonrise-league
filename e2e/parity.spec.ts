import { lookup } from "node:dns/promises"
import { readdirSync, readFileSync } from "node:fs"
import { expect, type Page, test } from "@playwright/test"

const port = Number(process.env.E2E_PORT ?? 4173) + 1000
const folder = new URL("../packages/engine/test/golden/", import.meta.url)
const golden = readdirSync(folder).map((file) => {
  const { digest }: { readonly digest: string } = JSON.parse(readFileSync(new URL(file, folder), "utf8"))
  return { name: file.replace(/\.json$/, ""), digest }
})

/**
 * Vite listens on the first address of "localhost" only. On a busy machine Firefox also tries the second one and reports
 * its refusal, so the page is opened by the address itself.
 */
async function openParity(page: Page) {
  const { address, family } = await lookup("localhost")
  await page.goto(`http://${family === 6 ? `[${address}]` : address}:${port}`)
}

test("the page replays every golden run", async ({ page }) => {
  await openParity(page)
  await expect(page.locator("[data-run]")).toHaveCount(6)
  const shown = await page.locator("[data-run]").evaluateAll((items) => items.map((item) => item.dataset.run))
  expect(shown.toSorted()).toEqual(golden.map(({ name }) => name).toSorted())
})

for (const { name, digest } of golden) {
  test(`${name} ends on the same digest here as in Node`, async ({ page }) => {
    await openParity(page)
    await expect(page.locator(`[data-run="${name}"]`), `digest of the golden run ${name}`).toHaveText(digest)
  })
}
