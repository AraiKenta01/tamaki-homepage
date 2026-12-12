import { expect, test, type APIRequestContext } from "@playwright/test";
import { TURNSTILE_TEST_TOKEN, uniqueIp, useUniqueIp } from "./helpers";

function post(request: APIRequestContext, data: Record<string, string>, ip = uniqueIp()) {
  return request.post("/api/bbs/posts", {
    data: { turnstileToken: TURNSTILE_TEST_TOKEN, ...data },
    headers: { "CF-Connecting-IP": ip },
  });
}

test("フォームから書き込むと最新の投稿に表示される", async ({ page }) => {
  await useUniqueIp(page);
  await page.goto("/bbs/");

  const body = `E2Eテスト投稿 ${Date.now()}`;
  await page.getByLabel("名前").fill("テスト太郎");
  await page.getByLabel("本文").fill(body);
  // テスト用サイトキーのTurnstileは自動で通り、隠しフィールドにトークンが入る
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "書き込む" }).click();

  await expect(page.locator("#bbs-form-message")).toHaveText("書き込みました。");
  await expect(page.locator("#bbs-latest-list")).toContainText(body);
  await expect(page.locator("#bbs-latest-list")).toContainText("テスト太郎");
});

test.describe("自動防御で拒否される投稿", () => {
  const cases: { title: string; data: Record<string, string>; status: number; error: string }[] = [
    { title: "NGワード", data: { body: "死ね" }, status: 400, error: "ng_word" },
    {
      title: "名前のNGワード",
      data: { name: "殺す", body: "こんにちは" },
      status: 400,
      error: "ng_word",
    },
    { title: "空の本文", data: { body: "   " }, status: 400, error: "empty_body" },
    {
      title: "長すぎる本文",
      data: { body: "あ".repeat(1001) },
      status: 400,
      error: "body_too_long",
    },
    {
      title: "Turnstileのトークンなし",
      data: { body: "こんにちは", turnstileToken: "" },
      status: 403,
      error: "turnstile_failed",
    },
  ];

  for (const c of cases) {
    test(c.title, async ({ request }) => {
      const res = await post(request, c.data);
      expect(res.status()).toBe(c.status);
      expect(await res.json()).toMatchObject({ success: false, error: c.error });
    });
  }

  test("同じIPから1分に6件目はレート制限", async ({ request }) => {
    const ip = uniqueIp();
    for (let i = 0; i < 5; i++) {
      expect((await post(request, { body: `連投${i}` }, ip)).status()).toBe(201);
    }
    const res = await post(request, { body: "連投6" }, ip);
    expect(res.status()).toBe(429);
    expect(await res.json()).toMatchObject({ error: "rate_limited" });
  });
});

test("過去ログはページ送りでき、投稿は新しい順に並ぶ", async ({ page, request }) => {
  // 1ページ20件。2ページ目ができるだけの投稿をIPを変えながら作る
  const marker = `ページ送り ${Date.now()}`;
  for (let i = 0; i < 21; i++) {
    expect((await post(request, { body: `${marker} #${i}` })).status()).toBe(201);
  }

  await useUniqueIp(page);
  await page.goto("/bbs/log/");
  const list = page.locator("#bbs-log-list");
  await expect(list).toContainText(`${marker} #20`);
  const text = (await list.textContent()) ?? "";
  expect(text.indexOf(`${marker} #20`)).toBeLessThan(text.indexOf(`${marker} #19`));
  await expect(page.locator("#bbs-pagination")).toContainText(/^1 \/ \d+ ページ/);

  await page.getByRole("link", { name: "古い方へ →" }).click();
  await expect(page).toHaveURL(/\?page=2$/);
  await expect(page.locator("#bbs-pagination")).toContainText("← 新しい方へ");
  await expect(page.locator("#bbs-pagination")).toContainText(/2 \/ \d+ ページ/);
});
