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
  use: {
    ...base.use,
    trace: "off",
    // 画面倍率が整数でない端末（Pixel 7など）では、別オリジンのTurnstileのiframeだけ等倍で描かれ、
    // 大きな空白に写る（撮影時だけの描画不具合）。サイト分離を切って実物どおりに写す。
    launchOptions: {
      args: [
        "--disable-site-isolation-trials",
        "--disable-features=IsolateOrigins,site-per-process",
      ],
    },
  },
});
