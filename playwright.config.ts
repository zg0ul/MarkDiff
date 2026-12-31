import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  use: { baseURL: "http://127.0.0.1:4398", channel: "chrome" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1400, height: 850 } }, testIgnore: /phone/ },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: /phone/ },
  ],
  webServer: { command: "node e2e/serve.mjs", url: "http://127.0.0.1:4398", reuseExistingServer: !process.env.CI },
});
