import { defineConfig, devices } from "@playwright/test";
const baseURL = process.env.CND_E2E_BASE_URL || "http://127.0.0.1:3000";
if (
  process.env.CND_E2E_ALLOW !== "1" ||
  !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname)
) {
  throw new Error("E2E tests require CND_E2E_ALLOW=1 and a local, isolated test deployment.");
}
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    launchOptions: process.env.CND_CHROME_PATH
      ? { executablePath: process.env.CND_CHROME_PATH }
      : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
