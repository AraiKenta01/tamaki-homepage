import { expect, test } from "@playwright/test";

test("ハイスコアはlocalStorageから読み込まれ、スタートでプレイ中になる", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("breakout-high-score", "1234"));
  await page.goto("/breakout/");

  await expect(page.locator("#breakout-highscore")).toHaveText("1234");
  await expect(page.locator("#breakout-state")).toHaveText("スタート待ち");

  const canvas = page.locator("#breakout-canvas");
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.x + box!.width, "キャンバスが画面からはみ出している").toBeLessThanOrEqual(
    viewport.width,
  );

  await page.locator("#breakout-pause-button").click();
  await expect(page.locator("#breakout-state")).toHaveText("プレイ中");
  await page.locator("#breakout-pause-button").click();
  await expect(page.locator("#breakout-state")).toHaveText("一時停止");
});
