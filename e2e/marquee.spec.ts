import { expect, test } from "@playwright/test";
import { useUniqueIp } from "./helpers";

// 中身はCMS次第なので、マーキーがあるときの性質だけを確かめる
test("TOPの新着マーキーには、今日以降の公演だけが流れる", async ({ page }) => {
  await useUniqueIp(page);
  await page.goto("/");
  const box = page.locator("#news-marquee");
  if ((await box.count()) === 0 || (await box.isHidden())) return;

  const items = box.locator(".top-marquee-item:not([hidden])");
  expect(await items.count()).toBeGreaterThan(0);

  const today = await page.evaluate(() => {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  });
  const dates = await box
    .locator("[data-schedule-date]:not([hidden])")
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.scheduleDate ?? ""));
  for (const date of dates) expect(date >= today, `${date} は今日以降`).toBe(true);
});

test("動きを減らす設定では、流さずに普通の行で表示する", async ({ page }) => {
  await useUniqueIp(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const box = page.locator("#news-marquee");
  test.skip((await box.count()) === 0 || (await box.isHidden()), "流す新着がない");
  await expect(box.locator("marquee")).toHaveCount(0);
  await expect(box.locator(".top-marquee-static .top-marquee-item").first()).toBeInViewport();
});
