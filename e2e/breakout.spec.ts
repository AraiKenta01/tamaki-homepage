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

test("粗い解像度で描き、描き直しは1秒20回程度まで", async ({ page }) => {
  await page.goto("/breakout/");
  const canvas = page.locator("#breakout-canvas");
  await expect(canvas).toHaveJSProperty("width", 160);
  await expect(canvas).toHaveJSProperty("height", 120);
  await expect(canvas).toHaveCSS("image-rendering", "pixelated");

  await page.locator("#breakout-pause-button").click();
  // 絵が変わった回数を数える。端末のフレームレートに左右されないよう、経過時間から上限を決める。
  const { changes, elapsed } = await canvas.evaluate(async (el: HTMLCanvasElement) => {
    const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const start = await nextFrame();
    let previous = el.toDataURL();
    let changes = 0;
    let now = start;
    while (now - start < 800) {
      now = await nextFrame();
      const current = el.toDataURL();
      if (current !== previous) changes++;
      previous = current;
    }
    return { changes, elapsed: now - start };
  });
  expect(changes, "動いていない").toBeGreaterThan(0);
  expect(changes, "滑らかに動きすぎている").toBeLessThanOrEqual(Math.ceil(elapsed / 50) + 2);
});
