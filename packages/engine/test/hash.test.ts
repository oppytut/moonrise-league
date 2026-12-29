import { expect, test } from "vitest"
import { digest } from "../src/hash.ts"

test("key order and undefined do not matter, values do", () => {
  expect(digest({ b: 1, a: [2, "x"], c: null, d: undefined })).toBe(digest({ c: null, a: [2, "x"], b: 1 }))
  expect(digest({ a: 1 })).not.toBe(digest({ a: 2 }))
  expect(() => digest({ a: 0.5 })).toThrow()
})
