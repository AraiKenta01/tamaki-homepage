import { expect, test } from "@playwright/test";
import { collectErrors, expectNoHorizontalOverflow, PAGES, useUniqueIp } from "./helpers";

for (const path of PAGES) {
  test(`${path} が表示でき、エラーも横はみ出しもない`, async ({ page }) => {
    await useUniqueIp(page);
    const errors = collectErrors(page);

    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("header.site-header h1")).toHaveText("玉置優里ホームページ");
    await page.waitForLoadState("networkidle");

    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}

test("サイト内リンクがすべて200を返す", async ({ page, request }) => {
  await useUniqueIp(page);
  const seen = new Set<string>();
  const queue = [...PAGES];

  while (queue.length > 0) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);

    const res = await request.get(path);
    expect(res.status(), `${path} のステータス`).toBe(200);
    if (!res.headers()["content-type"]?.includes("text/html")) continue;

    await page.goto(path);
    const hrefs = await page
      .locator("a[href]")
      .evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== new URL(page.url()).origin || url.pathname.startsWith("/admin")) continue;
      queue.push(url.pathname + url.search);
    }
  }

  // ディスコグラフィーの詳細ページまでたどれていること
  expect([...seen].some((p) => /^\/discography\/.+\//.test(p))).toBe(true);
});

test("存在しないAPIは404のJSONを返す", async ({ request }) => {
  const res = await request.get("/api/does-not-exist");
  expect(res.status()).toBe(404);
  expect(await res.json()).toEqual({ error: "Not Found" });
});
