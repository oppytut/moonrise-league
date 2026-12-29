import { expect, type Page, test } from "@playwright/test"

const demos = [
  "action-bar",
  "button",
  "form-arrow",
  "moon-row",
  "notice",
  "pill",
  "player-row",
  "role-glyph",
  "sheet",
  "slot-card",
  "stat-chip",
  "tab-bar",
]

async function open(page: Page, hash: string) {
  await page.goto(`/${hash}`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function capture(page: Page, name: string, fullPage = true) {
  const prefix = process.env.CAPTURE_PREFIX
  const file = `${name}-${test.info().project.name}.png`
  await page.screenshot({
    path: prefix ? `${prefix}-${file}` : test.info().outputPath(file),
    fullPage,
    animations: "disabled",
  })
}

const smallTargets = (page: Page) =>
  page.locator("button, a").evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const box = node.getBoundingClientRect()
      if (box.width === 0 || (box.width >= 43.5 && box.height >= 43.5)) return []
      return [`${node.className} "${node.textContent}" ${Math.round(box.width)}x${Math.round(box.height)}`]
    }),
  )

const cutOff = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) found.push("page scrolls sideways")
    for (const node of document.querySelectorAll<HTMLElement>("main *, footer, dialog[open] *, :popover-open *")) {
      if (node.closest(".visually-hidden, svg")) continue
      const box = node.getBoundingClientRect()
      if (box.width === 0) continue
      const name = `${node.tagName}.${node.className} "${node.textContent?.slice(0, 30)}"`
      if (box.right > innerWidth + 0.5 || box.left < -0.5) found.push(`outside the screen: ${name}`)
      if (node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== "inline")
        found.push(`content wider than box: ${name}`)
    }
    return found
  })

const enlargeText = (page: Page) =>
  page.evaluate(() => {
    document.documentElement.style.fontSize = "200%"
  })

test("the gallery lists every demo of the design system", async ({ page }) => {
  await open(page, "#/dev-ui")
  for (const demo of demos) await expect(page.getByRole("link", { name: demo, exact: true })).toBeVisible()
  await capture(page, "gallery")
})

for (const demo of demos) {
  test(`${demo}: fits the screen with full-size touch targets, also at 200% text`, async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") errors.push(message.text())
    })
    await open(page, `#/dev-ui/${demo}`)
    await expect(page.locator(".demo-state").first()).toBeVisible()
    expect(await cutOff(page)).toEqual([])
    expect(await smallTargets(page)).toEqual([])
    await capture(page, demo)

    await enlargeText(page)
    expect(await cutOff(page)).toEqual([])
    await capture(page, `${demo}-text200`)
    expect(errors).toEqual([])
  })
}

test("keyboard focus is a ring in the you color", async ({ page }) => {
  await open(page, "#/dev-ui/button")
  await expect(page.locator(".demo-state").first()).toBeVisible()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Tab")
  const focused = page.locator(":focus")
  await expect(focused).toHaveText("Mulai musim")
  await expect(focused).toHaveCSS("outline-color", "rgb(245, 214, 123)")
  await expect(focused).toHaveCSS("outline-style", "solid")
})

test("the sheet opens as a modal and Escape, the close button and the backdrop close it", async ({ page }) => {
  await open(page, "#/dev-ui/sheet")
  const opener = page.getByRole("button", { name: "Buka lembar", exact: true })
  const sheet = page.getByRole("dialog", { name: "Pilih slot" })

  await opener.click()
  await expect(sheet).toBeVisible()
  await capture(page, "sheet-open", false)
  expect(await smallTargets(page)).toEqual([])
  await page.keyboard.press("Escape")
  await expect(sheet).toBeHidden()
  await expect(opener).toBeFocused()

  await opener.click()
  await sheet.getByRole("button", { name: "Tutup" }).click()
  await expect(sheet).toBeHidden()

  await opener.click()
  await page.mouse.click(5, 5)
  await expect(sheet).toBeHidden()

  await enlargeText(page)
  await opener.click()
  expect(await cutOff(page)).toEqual([])
  await capture(page, "sheet-open-text200", false)
  await sheet.getByRole("button", { name: "Pasang" }).click()
  await expect(sheet).toBeHidden()
})

test("a stat chip explains its number in a popover", async ({ page }) => {
  await open(page, "#/dev-ui/stat-chip")
  const chip = page.getByRole("button", { name: /^OVR/ }).first()
  const popover = page.getByRole("dialog", { name: /^OVR/ }).first()

  await chip.click()
  await expect(popover).toBeVisible()
  expect(await cutOff(page)).toEqual([])
  await capture(page, "stat-chip-open", false)
  await page.keyboard.press("Escape")
  await expect(popover).toBeHidden()

  await enlargeText(page)
  await chip.click()
  await expect(popover).toBeVisible()
  expect(await cutOff(page)).toEqual([])
  await capture(page, "stat-chip-open-text200", false)
  await popover.getByRole("button", { name: "Tutup" }).click()
  await expect(popover).toBeHidden()
})

test("tabs are operated with arrow keys", async ({ page }) => {
  await open(page, "#/dev-ui/tab-bar")
  const tabs = page.getByRole("tablist", { name: "Panel siaran" }).first()
  await tabs.getByRole("tab", { name: "Peta" }).focus()
  await page.keyboard.press("ArrowRight")
  await expect(tabs.getByRole("tab", { name: "Klasemen" })).toBeFocused()
  await expect(tabs.getByRole("tab", { name: "Klasemen" })).toHaveAttribute("aria-selected", "true")
  await page.keyboard.press("End")
  await expect(tabs.getByRole("tab", { name: "Detail" })).toHaveAttribute("aria-selected", "true")
})

// Only the draft and the season must fit one viewport; the other pages may scroll down.
const ONE_VIEWPORT = new Set(["#/draft", "#/musim"])

test("every route has one main, a title and the footer", async ({ page }) => {
  for (const route of ["", "#/draft", "#/latihan", "#/musim", "#/hasil", "#/cara-main", "#/tentang", "#/unknown"]) {
    await open(page, route)
    await expect(page.getByRole("main")).toHaveCount(1)
    await expect(page.getByRole("contentinfo")).toContainText("tidak berafiliasi")
    const size = await page.evaluate(() => ({
      fits: document.documentElement.scrollHeight <= innerHeight,
      sideways: document.documentElement.scrollWidth > innerWidth,
    }))
    expect(size.sideways, route).toBe(false)
    if (ONE_VIEWPORT.has(route)) expect(size.fits, route).toBe(true)
  }
  await open(page, "#/")
  await capture(page, "home-shell", false)
})
