import * as fc from "fast-check"
import { expect, test } from "vitest"
import { digest } from "../src/hash.ts"

const RUNS = { seed: 20261229, numRuns: 300 }

test("digest reproduces the known answers of the contract", () => {
  expect(digest({ b: 1, a: [2, "x"], c: null })).toBe("53767ca6")
  expect(digest([])).toBe("c570341f")
  expect(digest({})).toBe("3ff9b36c")
  expect(digest("moonrise")).toBe("815b5d7c")
})

test("key order and undefined members do not change the digest", () => {
  expect(digest({ b: 1, a: [2, "x"], c: null, d: undefined })).toBe(digest({ c: null, a: [2, "x"], b: 1 }))
  expect(digest({ a: 1, b: undefined })).toBe(digest({ a: 1 }))
})

test("digest rejects values outside canonical JSON with a TypeError", () => {
  const sparse: number[] = []
  sparse[2] = 1
  expect(() => digest(0.5)).toThrow(TypeError)
  expect(() => digest(Number.NaN)).toThrow(TypeError)
  expect(() => digest(Number.POSITIVE_INFINITY)).toThrow(TypeError)
  expect(() => digest(() => 1)).toThrow(TypeError)
  expect(() => digest(undefined)).toThrow(TypeError)
  expect(() => digest(1n)).toThrow(TypeError)
  expect(() => digest(new Date(0))).toThrow(TypeError)
  expect(() => digest({ a: [0.5] })).toThrow(TypeError)
  expect(() => digest(sparse)).toThrow(TypeError)
})

test("digest ignores key order at every depth", async () => {
  await fc.assert(
    fc.property(
      fc.uniqueArray(fc.tuple(fc.string({ maxLength: 8 }), fc.integer({ min: -1000, max: 1000 })), {
        minLength: 1,
        maxLength: 6,
        selector: ([key]) => key,
      }),
      (pairs) => {
        const forward = Object.fromEntries(pairs)
        const backward = Object.fromEntries([...pairs].reverse())
        expect(digest({ outer: forward })).toBe(digest({ outer: backward }))
      },
    ),
    RUNS,
  )
})

test("changing any one value changes the digest", async () => {
  await fc.assert(
    fc.property(
      fc.uniqueArray(fc.tuple(fc.string({ maxLength: 8 }), fc.integer({ min: -1000, max: 1000 })), {
        minLength: 1,
        maxLength: 6,
        selector: ([key]) => key,
      }),
      (pairs) => {
        const changed = pairs.map((pair, index) => (index === 0 ? ([pair[0], pair[1] + 1] as const) : pair))
        expect(digest(Object.fromEntries(changed))).not.toBe(digest(Object.fromEntries(pairs)))
      },
    ),
    RUNS,
  )
})
