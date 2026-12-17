/// <reference types="node" />
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// 見た目レビュー（heisei-reviewer）に渡すスクリーンショットを撮る。テストではなく撮影専用。
// サーバー・D1・画面サイズはE2Eと同じものを使う。
export default defineConfig({
  ...base,
  testDir: "./review",
  retries: 0,
  reporter: "list",
  use: { ...base.use, trace: "off" },
});
