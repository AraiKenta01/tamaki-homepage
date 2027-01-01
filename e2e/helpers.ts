import { expect, type Page } from "@playwright/test";

/** サイト内の全ページ。ナビに載らない詳細ページはリンクをたどって確かめる。 */
export const PAGES = [
  "/",
  "/schedule/",
  "/discography/",
  "/bbs/",
  "/bbs/log/",
  "/breakout/",
  "/works/",
  "/contact/",
];

/**
 * テストごとに別のIPとして振る舞う。カウンター（直前と同じIPは加算しない）と
 * 掲示板のレート制限（IPごとに1分5件）がテスト同士で干渉しないようにするため。
 * wrangler devは CF-Connecting-IP をクライアントの値のまま渡す。
 */
export function uniqueIp(): string {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `10.${n()}.${n()}.${n()}`;
}

export async function useUniqueIp(page: Page, ip = uniqueIp()): Promise<string> {
  // setExtraHTTPHeadersは外部（Turnstile）へのリクエストにも付いて読み込みを壊すので、
  // このサイト宛てのリクエストにだけヘッダーを足す。
  await page.unroute("**/*");
  await page.route("**/*", (route) => {
    const request = route.request();
    if (new URL(request.url()).hostname !== "localhost") return route.continue();
    return route.continue({ headers: { ...request.headers(), "cf-connecting-ip": ip } });
  });
  return ip;
}

/** ページ内で起きたコンソールエラーと未捕捉の例外を集める。 */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

/** 横スクロールが出ていない（スマホで表示が崩れていない）こと。 */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, "ページが横にはみ出している").toBeLessThanOrEqual(0);
}

/** 掲示板APIにTurnstileのテスト用トークンで投稿する。 */
export const TURNSTILE_TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
