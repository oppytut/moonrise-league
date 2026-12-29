import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, expect, test, vi } from "vitest"

vi.setConfig({ testTimeout: 60_000 })

const folder = mkdtempSync(join(tmpdir(), "moonrise-data-"))
afterAll(() => rmSync(folder, { recursive: true }))

const cli = fileURLToPath(new URL("cli.ts", import.meta.url))
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" })

test("generate writes the same valid bytes twice", () => {
  const [first, second] = [join(folder, "first.json"), join(folder, "second.json")]
  expect(run("generate", first).status).toBe(0)
  expect(run("generate", second).status).toBe(0)
  expect(readFileSync(first).equals(readFileSync(second))).toBe(true)
  expect(run("generate").stdout).toBe(readFileSync(first, "utf8"))
  expect(run("validate", first)).toMatchObject({ status: 0, stderr: "" })
})

test("validate exits 1 and points to file, line, path and rule", () => {
  const file = join(folder, "broken.json")
  const text = run("generate").stdout.replace(/"rating": \d+/, '"rating": 96')
  writeFileSync(file, text)
  const line = text.split("\n").findIndex((row) => row.includes('"rating": 96')) + 1
  const { status, stderr } = run("validate", file)
  expect(status).toBe(1)
  expect(stderr).toContain(`${file}:${line} teams[0].players[0].rating: rating must be an integer from 60 to 95`)
})

test("a missing file and a wrong command are explained without a stack trace", () => {
  const missing = run("validate", join(folder, "missing.json"))
  expect(missing.status).toBe(1)
  expect(missing.stderr).toMatch(/^cannot read .*missing\.json/)
  for (const args of [[], ["validate"], ["publish"]]) {
    const { status, stderr } = run(...args)
    expect(status).toBe(2)
    expect(stderr).toMatch(/^usage:/)
  }
})
