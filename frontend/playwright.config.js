import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:5173", trace: "retain-on-failure" },
  webServer: [
    {
      command: "node ../backend/tests/browserServer.cjs",
      url: "http://127.0.0.1:3011/api/health",
      timeout: 180000,
      reuseExistingServer: false,
    },
    {
      command:
        "npm run build && npm run preview -- --host 127.0.0.1 --port 5173 --strictPort",
      env: { VITE_API_URL: "http://127.0.0.1:3011/api" },
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: "tablet", use: { viewport: { width: 820, height: 1180 } } },
  ],
});
