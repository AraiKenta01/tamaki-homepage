import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  PAGES,
  TURNSTILE_TEST_TOKEN,
  uniqueIp,
  useUniqueIp,
} from "./helpers";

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

test("AAは1行目を含む全行の行頭の空白を保って表示される", async ({ page }) => {
  await useUniqueIp(page);
  await page.goto("/bbs/");

  const body = [
    "\u3000\u3000∧＿∧",
    "\u3000（\u3000´∀｀） " + Date.now(),
    "  （\u3000\u3000\u3000\u3000）",
    "\u3000｜ ｜\u3000|",
  ].join("\n");
  await page.getByLabel("本文").fill(body);
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", {
    timeout: 15_000,
  });
  const response = page.waitForResponse(
    (res) => res.url().endsWith("/api/bbs/posts") && res.request().method() === "POST",
  );
  await page.getByRole("button", { name: "書き込む" }).click();
  expect((await (await response).json()).post.body).toBe(body);

  const shown = page.locator(".bbs-post-body", { hasText: body.split("\n")[1] });
  expect(await shown.textContent()).toBe(body);
  await expect(shown).toHaveCSS("white-space", "pre");
});

test("本文は4000字まで書き込める", async ({ page, request }) => {
  const res = await post(request, { body: "あ".repeat(4000) });
  expect(res.status()).toBe(201);
  expect((await res.json()).post.body).toHaveLength(4000);

  await useUniqueIp(page);
  await page.goto("/bbs/");
  await expect(page.getByLabel("本文")).toHaveAttribute("maxlength", "4000");
});

test("長い行は投稿の中で横スクロールし、ページは横にはみ出さない", async ({ page, request }) => {
  expect((await post(request, { body: "━".repeat(300) })).status()).toBe(201);

  await useUniqueIp(page);
  for (const path of ["/bbs/", "/bbs/log/"]) {
    await page.goto(path);
    const body = page.locator(".bbs-post-body").first();
    await expect(body).toHaveText("━".repeat(300));
    expect(await body.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    await expectNoHorizontalOverflow(page);
  }
});

for (const path of PAGES) {
  const isBbs = path.startsWith("/bbs/");
  test(`AA用フォントは${isBbs ? "読み込まれる" : "読み込まれない"}: ${path}`, async ({
    page,
    request,
  }) => {
    if (isBbs) expect((await post(request, { body: "フォント確認" })).status()).toBe(201);
    const fonts: string[] = [];
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.startsWith("/fonts/")) fonts.push(req.url());
    });
    await useUniqueIp(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    if (isBbs) {
      await expect.poll(() => fonts).toContainEqual(expect.stringContaining("Saitamaar"));
    } else {
      expect(fonts).toEqual([]);
    }
  });
}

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
      title: "全角空白と改行だけの本文",
      data: { body: "\u3000\n \n\u3000" },
      status: 400,
      error: "empty_body",
    },
    {
      title: "長すぎる本文",
      data: { body: "あ".repeat(4001) },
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
    // レート制限は60秒ごとの区切りで数え直す。連投の途中で区切りをまたぐと数が0に戻るので、
    // 「ちょうど6件目」ではなく「最大2区切り分（11件）のうちに拒否され、その前に5件以上通る」で確かめる。
    const ip = uniqueIp();
    const statuses: number[] = [];
    let limited: Awaited<ReturnType<typeof post>> | undefined;
    for (let i = 0; i < 11 && !limited; i++) {
      const res = await post(request, { body: `連投${i}` }, ip);
      statuses.push(res.status());
      if (res.status() === 429) limited = res;
    }
    expect(limited, `連投の結果: ${statuses.join(",")}`).toBeDefined();
    expect(statuses.slice(0, -1).every((status) => status === 201)).toBe(true);
    expect(statuses.length - 1).toBeGreaterThanOrEqual(5);
    expect(await limited!.json()).toMatchObject({ error: "rate_limited" });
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
