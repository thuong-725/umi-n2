import { defineConfig, devices } from "@playwright/test";

const PORT = 5199;
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "may-tinh", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1280, height: 900 } } },
    { name: "dien-thoai", use: { ...devices["Pixel 7"], channel: "chrome", viewport: { width: 360, height: 780 } } },
  ],
  webServer: { command: `npx vite --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: true },
});
