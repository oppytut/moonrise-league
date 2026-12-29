import { defineConfig } from "vitest/config"

export default defineConfig({
  test: { include: ["packages/engine/balance/*.balance.ts"], testTimeout: 300_000, silent: false },
})
