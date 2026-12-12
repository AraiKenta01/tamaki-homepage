import { expect, test } from "@playwright/test";

test("表示されている公演はすべて今日以降の開催", async ({ page }) => {
  await page.goto("/schedule/");
  const dates = await page
    .locator("[data-schedule-date]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-schedule-date")!));

  const today = new Date();
  const todayStr = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  for (const date of dates) {
    expect(date >= todayStr, `${date} は過去の公演`).toBe(true);
  }
  if (dates.length === 0) {
    await expect(page.getByText("現在、公開予定のスケジュールはありません。")).toBeVisible();
  }
});
