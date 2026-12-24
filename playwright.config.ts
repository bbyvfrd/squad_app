import { defineConfig, devices } from "@playwright/test";

// When PLAYWRIGHT_BASE_URL is set (deploy.yml smoke), target that deployment
// and skip the local webServer. Unset (local dev / ci.yml), boot `pnpm start`.
const deployed = !!process.env.PLAYWRIGHT_BASE_URL;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  // A deployed app is further away than the one ci.yml boots, and so may take longer to answer.
  timeout: deployed ? 90_000 : 30_000,
  expect: { timeout: deployed ? 15_000 : 5_000 },
  use: {
    baseURL,
    trace: "on-first-retry",
    // The 3D scenes of /welcome are drawn in software here. A page closed while one is being
    // drawn can leave the whole browser without frames for seconds, and the next test in it
    // then keeps its placeholder or fails with "Unable to capture screenshot". So only
    // welcome-3d.spec.ts, which gets a browser of its own, has them.
    launchOptions: { args: ["--disable-3d-apis"] },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: deployed
    ? undefined
    : {
        command: "pnpm start",
        // Probe the health route, not `/`: there is no root page in v1 (only /app and /venue),
        // so `/` returns 404 and Playwright would never see a ready (2xx/3xx) response. `pnpm start`
        // (next start) auto-loads .env.local, so the health route reports db-up.
        url: "http://127.0.0.1:3000/api/health",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
