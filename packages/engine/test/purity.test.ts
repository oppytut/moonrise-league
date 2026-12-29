import { readdirSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"

const SRC = new URL("../src/", import.meta.url)
const MATH = new Set(["imul", "floor", "trunc", "min", "max", "abs"])

export function impurities(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
  const found = [...code.matchAll(/\b(Date|Intl|performance|crypto|globalThis|localeCompare|toLocale\w*)\b|\*\*/g)].map(
    (m) => m[0],
  )
  for (const m of code.matchAll(/\bMath\b(?:\.(\w+))?/g)) if (!m[1] || !MATH.has(m[1])) found.push(m[0])
  return found
}

test("engine source uses only exact, clock-free operations", () => {
  for (const name of readdirSync(SRC, { recursive: true, encoding: "utf8" })) {
    if (name.endsWith(".ts"))
      expect({ name, found: impurities(readFileSync(new URL(name, SRC), "utf8")) }).toEqual({ name, found: [] })
  }
})

test("the guard catches aliases the linter misses", () => {
  const cases = [
    "const M = Math",
    "globalThis.Math.random()",
    'Math["random"]()',
    "new Date()",
    "2 ** 3",
    "Math.exp(1)",
    "const { random } = Math",
  ]
  for (const source of cases) expect(impurities(source).length, source).toBeGreaterThan(0)
})
