import { defineConfig } from "@playwright/test"

// Parallel agents set E2E_PORT, so their builds, servers and results never collide.
// Vite refuses two processes with the same root and mode, so the mode carries the port too.
const port = Number(process.env.E2E_PORT ?? 4173)
const parityPort = port + 1000
const mode = `--mode e2e-${port}`
const parityOnly = /parity\.spec\.ts/
// Without an installed Chrome: E2E_CHANNEL=chromium-headless-shell, after `playwright install --only-shell chromium`.
const channel = process.env.E2E_CHANNEL ?? "chrome"
const chrome = (width: number, height: number, isMobile: boolean) => ({
  channel,
  viewport: { width, height },
  isMobile,
  hasTouch: isMobile,
})

export default defineConfig({
  testDir: "./e2e",
  outputDir: `test-results/${port}`,
  retries: 0,
  use: { baseURL: `http://localhost:${port}`, locale: "id-ID" },
  projects: [
    { name: "phone-small", use: chrome(360, 640, true), testIgnore: parityOnly },
    { name: "phone", use: chrome(390, 844, true), testIgnore: parityOnly },
    { name: "laptop", use: chrome(1280, 720, false) },
    { name: "firefox", use: { browserName: "firefox" }, testMatch: parityOnly },
    { name: "webkit", use: { browserName: "webkit" }, testMatch: parityOnly },
  ],
  webServer: [
    {
      command: `pnpm --filter @moonrise/web build ${mode} --outDir dist-e2e/${port} && pnpm --filter @moonrise/web preview ${mode} --outDir dist-e2e/${port} --port ${port} --strictPort`,
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: `pnpm exec vite e2e/parity ${mode} --port ${parityPort} --strictPort`,
      url: `http://localhost:${parityPort}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
})
