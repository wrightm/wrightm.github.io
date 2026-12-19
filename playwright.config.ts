import { defineConfig, devices } from "@playwright/test";

const port = 4173;
const local = `http://localhost:${port}/`;

// SMOKE_ORIGIN points the same tests at a deployed copy (the origin only, no path), so the
// live site is checked after each deploy. Without it they run against `pnpm serve` on out/.
const liveOrigin = process.env.SMOKE_ORIGIN;
const site = liveOrigin ? `${liveOrigin.replace(/\/$/, "")}/` : local;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: site },
  // Desktop Chrome, desktop Safari and a phone: every page is checked in all three.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "phone", use: { ...devices["iPhone 15"] } },
  ],
  webServer: liveOrigin
    ? undefined
    : {
        command: "pnpm serve",
        url: local,
        reuseExistingServer: !process.env.CI,
      },
});
