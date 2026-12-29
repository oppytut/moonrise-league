import { expect, test } from "vitest"
import { digest } from "../src/hash.ts"

test("runs only through pnpm test:balance", () => {
  expect(digest([])).toBe("c570341f")
})
