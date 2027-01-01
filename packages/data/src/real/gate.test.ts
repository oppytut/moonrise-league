import { expect, test } from "vitest"
import { PERMISSION_FILE, REAL_CATALOG_FILE, realCatalogNameProblems } from "./gate.ts"

test("only the fixed real catalog file may hold real data", () => {
  expect(realCatalogNameProblems([{ name: "sample.json", kind: "sample" }])).toEqual([])
  expect(realCatalogNameProblems([{ name: REAL_CATALOG_FILE, kind: "real" }])).toEqual([])
  expect(realCatalogNameProblems([{ name: "other.json", kind: "real" }])).toEqual([
    '"other.json" holds a real catalog; real data may only live in real.json',
  ])
  expect(realCatalogNameProblems([{ name: "real-old.json", kind: "real" }])).toEqual([
    '"real-old.json" holds a real catalog; real data may only live in real.json',
  ])
  expect(realCatalogNameProblems([{ name: "notes.json", kind: undefined }])).toEqual([])
})

test("the fixed file names are the approved ones", () => {
  expect(REAL_CATALOG_FILE).toBe("real.json")
  expect(PERMISSION_FILE).toBe("PERMISSION.md")
})
