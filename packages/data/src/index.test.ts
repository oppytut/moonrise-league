import { expect, test } from "vitest"
import { Catalog } from "./index.ts"

test("rejects a wrong schema version", () => {
  expect(Catalog.safeParse({ schema: 2, value: 1 }).success).toBe(false)
})
