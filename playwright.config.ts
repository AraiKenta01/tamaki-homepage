/// <reference types="node" />
import { defineConfig, devices } from "@playwright/test";

// 複数のworktreeで同時にE2Eを動かすときは、E2E_PORTで別のポートを指定する。
const PORT = Number(process.env.E2E_PORT ?? 8788);

// E2Eは `npm run e2e:build` で作ったdist（Turnstileのテスト用サイトキー入り）を
// `wrangler dev` + 空のローカルD1で配信し、Workerの /api/* も含めて実際の構成に近い形で試す。
export default defineConfig({
  testDir: "./e2e",
  // サーバーとD1は全テストで共有する。順に実行して、テスト同士が件数などで干渉しないようにする。
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run e2e:serve",
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: "false", E2E_PORT: String(PORT) },
  },
});
