import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, test } from "vitest"
import { BrandMark, crest } from "./brand-mark.tsx"

const shipped = (file: string) => readFileSync(new URL(`../../public/${file}`, import.meta.url))

describe("the mark of the product", () => {
  test("the app icon draws the same crest", () => {
    const icon = shipped("icon.svg").toString("utf8")
    for (const outline of Object.values(crest)) expect(icon).toContain(`d="${outline}"`)
  })

  test("it is decoration until it gets a label", () => {
    expect(renderToStaticMarkup(createElement(BrandMark))).toContain('role="img" aria-hidden="true"')
    expect(renderToStaticMarkup(createElement(BrandMark, { label: "Nama" }))).toContain('aria-label="Nama"')
  })

  test("the manifest names icons that exist, with their real size and under any base path", () => {
    const manifest: { start_url: string; scope: string; icons: { src: string; sizes: string; type: string }[] } =
      JSON.parse(shipped("manifest.webmanifest").toString("utf8"))
    expect([manifest.start_url, manifest.scope]).toEqual(["./", "./"])
    for (const { src, sizes, type } of manifest.icons) {
      expect(src).not.toMatch(/^\/|:/)
      const file = shipped(src)
      if (type === "image/png") expect(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`).toBe(sizes)
    }
  })
})
