import { digest } from "@moonrise/engine"
import { expect, test } from "vitest"

test("the web app can use the engine package", () => {
  expect(digest([])).toBe("c570341f")
})
