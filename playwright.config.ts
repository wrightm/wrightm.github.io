import { defineConfig, devices } from "@playwright/test";
import { DEFAULTS } from "./scripts/serve";

// The port `pnpm serve` listens on by default, so the two cannot drift apart.
const local = `http://localhost:${DEFAULTS.port}/`;

// SMOKE_ORIGIN points the same tests at a deployed copy (the origin only, no path), so the
// live site is checked after each deploy. Without it they run against `pnpm serve` on out/.
const liveOrigin = process.env.SMOKE_ORIGIN;
const site = liveOrigin ? `${liveOrigin.replace(/\/$/, "")}/` : local;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: site },
  // Desktop Chrome, desktop Safari and a phone: every page is checked in all three. A test tagged
  // @chromium-only measures something the same in every browser (a page's weight), so it runs in
  // Chrome alone; the other two leave it out rather than skip it. test-gates.test.ts pins this.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, grepInvert: /@chromium-only/ },
    { name: "phone", use: { ...devices["iPhone 15"] }, grepInvert: /@chromium-only/ },
  ],
  webServer: liveOrigin
    ? undefined
    : {
        command: "pnpm serve",
        url: local,
        // Never attach to a server already on the port: it may be another site's (the learning
        // repo previews on 4173), and testing it would pass or fail for the wrong site. A busy
        // port fails loudly instead. test-gates.test.ts pins this.
        reuseExistingServer: false,
      },
});
