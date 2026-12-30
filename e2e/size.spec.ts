import { execSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"
import { expect, type Page, test } from "@playwright/test"
import { type PreviewServer, preview } from "vite"

const LIMIT_BYTES = 300_000
const port = process.env.E2E_PORT ?? "4173"
const web = fileURLToPath(new URL("../apps/web/", import.meta.url))
const outDir = `dist-e2e/${port}-production`

let server: PreviewServer | undefined
let origin = ""

/** What `pnpm build` makes, in a folder of its own. Hidden source maps name every module and change no shipped byte. */
function buildForProduction() {
  const { NODE_ENV: _, ...env } = process.env
  execSync(`pnpm --filter @moonrise/web build --outDir ${outDir} --sourcemap hidden`, { env, stdio: "pipe" })
}

test.beforeAll(async () => {
  test.skip(test.info().project.name !== "laptop", "the files are the same at every screen size")
  test.setTimeout(180_000)
  buildForProduction()
  server = await preview({ root: web, build: { outDir }, preview: { port: 0, host: "localhost" }, logLevel: "warn" })
  const url = server.resolvedUrls?.local[0]
  if (!url) throw new Error("the preview server has no address")
  origin = url
})

test.afterAll(() => server?.close())

async function openHome(page: Page, path = "") {
  await page.goto(`${origin}${path}`)
  await expect(page.getByRole("button", { name: /^Normal/ })).toBeEnabled()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState("networkidle")
}

test("the first load of home is at most 300 KB compressed", async ({ page }) => {
  const files: Promise<{ name: string; raw: number; gzip: number }>[] = []
  page.on("response", (response) => {
    const url = response.url()
    if (url.startsWith("data:")) return
    const name = url === origin ? "index.html" : url.replace(`${origin}assets/`, "")
    files.push(response.body().then((body) => ({ name, raw: body.length, gzip: gzipSync(body).length })))
  })
  await openHome(page)

  const loaded = (await Promise.all(files)).toSorted((a, b) => b.gzip - a.gzip)
  const total = loaded.reduce((sum, { gzip }) => sum + gzip, 0)
  const lines = loaded.map(({ name, raw, gzip }) => `${String(gzip).padStart(8)} ${String(raw).padStart(8)}  ${name}`)
  console.log(["    gzip      raw  file", ...lines, `${String(total).padStart(8)} bytes of ${LIMIT_BYTES}`].join("\n"))

  const names = loaded.map(({ name }) => name).join("\n")
  for (const kind of [/^index\.html$/m, /\.js$/m, /\.css$/m, /\.woff2$/m, /^sample-.*\.json$/m])
    expect(names).toMatch(kind)
  expect(total).toBeLessThanOrEqual(LIMIT_BYTES)
})

test("the production build holds no gallery and no demo", async ({ page }) => {
  const folder = `${web}${outDir}`
  const files = readdirSync(folder, { recursive: true, encoding: "utf8" })
  const read = (file: string) => readFileSync(`${folder}/${file}`, "utf8")

  const modules = files
    .filter((file) => file.endsWith(".js.map"))
    .flatMap((file): readonly string[] => JSON.parse(read(file)).sources)
  expect(modules.some((module) => module.endsWith("src/screens/home.tsx"))).toBe(true)
  expect(modules.filter((module) => /src\/dev\/|\.demo\.tsx$|demo-state|fixture/.test(module))).toEqual([])

  const shipped = files.filter((file) => /\.(html|js|css)$/.test(file))
  expect(shipped.filter((file) => /gallery|demo/.test(file) || /dev-ui|demo-state/.test(read(file)))).toEqual([])
  expect(shipped.filter((file) => !file.endsWith(".css") && read(file).includes("bc-demo"))).toEqual([])
  await openHome(page, "#/dev-ui")
  await expect(page.getByRole("link", { name: "stat-chip" })).toHaveCount(0)
})
