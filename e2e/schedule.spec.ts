import { expect, test, type Page } from "@playwright/test";

const EMPTY_MESSAGE = "現在、公開予定のスケジュールはありません。";

function toDateStr(d: Date): string {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function visibleDates(page: Page): Promise<string[]> {
  return page
    .locator("[data-schedule-date]:visible")
    .evaluateAll((els) => els.map((el) => el.getAttribute("data-schedule-date")!));
}

test("表示されている公演はすべて今日以降の開催", async ({ page }) => {
  await page.goto("/schedule/");
  const dates = await visibleDates(page);

  const today = toDateStr(new Date());
  for (const date of dates) {
    expect(date >= today, `${date} は過去の公演`).toBe(true);
  }
  await expect(page.getByText(EMPTY_MESSAGE)).toBeVisible({ visible: dates.length === 0 });
});

test("ビルド後に開催日が過ぎた公演は、閲覧した日を基準に隠れる", async ({ page }) => {
  // CMSの内容に左右されないよう、ビルド時点では「今後」だった公演を2件差し込んだHTMLを返す
  await page.route("**/schedule/", async (route) => {
    const res = await route.fetch();
    const html = (await res.text()).replace(
      '<div class="box" id="schedule-empty"',
      '<div class="box" data-schedule-date="2099-06-01">A</div>' +
        '<div class="box" data-schedule-date="2099-06-02">B</div>' +
        '<div class="box" id="schedule-empty"',
    );
    await route.fulfill({ response: res, body: html });
  });

  // 1件目の当日はまだ表示する
  await page.clock.setFixedTime(new Date("2099-06-01T23:00:00"));
  await page.goto("/schedule/");
  expect(await visibleDates(page)).toEqual(["2099-06-01", "2099-06-02"]);
  await expect(page.getByText(EMPTY_MESSAGE)).toBeHidden();

  // 1件目の翌日（ビルドし直していない状態）には1件目だけ隠れる
  await page.clock.setFixedTime(new Date("2099-06-02T00:30:00"));
  await page.reload();
  expect(await visibleDates(page)).toEqual(["2099-06-02"]);
  await expect(page.getByText(EMPTY_MESSAGE)).toBeHidden();

  // 全部過ぎたら「公開予定はありません」
  await page.clock.setFixedTime(new Date("2099-06-03T00:30:00"));
  await page.reload();
  expect(await visibleDates(page)).toEqual([]);
  await expect(page.getByText(EMPTY_MESSAGE)).toBeVisible();
});

test("すべての公演が過ぎたら「公開予定はありません」を表示する", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2100-01-01T12:00:00"));
  await page.goto("/schedule/");

  expect(await visibleDates(page)).toEqual([]);
  await expect(page.getByText(EMPTY_MESSAGE)).toBeVisible();
});
