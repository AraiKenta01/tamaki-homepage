import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { PAGES, TURNSTILE_TEST_TOKEN, uniqueIp, useUniqueIp } from "../e2e/helpers";

// 出力先: screenshots/<desktop|mobile>/<ページ名>.png（gitignore対象）
// ブロック崩しはプレイ中の連続コマ（breakout-frame-01..12.png、描画1回ごと≒1/60秒間隔）も撮り、動きの粗さを見られるようにする。
const OUT = "screenshots";

const fileName = (path: string) =>
  path === "/" ? "top" : path.replaceAll("/", "-").replace(/^-|-$/g, "");

// 掲示板の見た目（AAを含む）を見るための投稿。D1は撮影のたびに空から作り直される。
const SAMPLE_POSTS = [
  { name: "名無しさん", body: "はじめまして！ライブ楽しかったです♪" },
  {
    name: "AA職人",
    body: [
      "　　∧＿∧",
      "　（　´∀｀）　＜　トロンボーン最高！",
      "　（　　　　）",
      "　｜ ｜　|",
      "　（_＿)＿）",
    ].join("\n"),
  },
  { name: "常連", body: "ｷﾀ━━━━━━(ﾟ∀ﾟ)━━━━━━ !!!!!" },
];

test.beforeAll(async ({ request }, testInfo) => {
  rmSync(`${OUT}/${testInfo.project.name}`, { recursive: true, force: true });
  mkdirSync(`${OUT}/${testInfo.project.name}`, { recursive: true });
  if (testInfo.project.name !== "desktop") return;
  for (const post of SAMPLE_POSTS) {
    await request.post("/api/bbs/posts", {
      data: { ...post, turnstileToken: TURNSTILE_TEST_TOKEN },
      headers: { "CF-Connecting-IP": uniqueIp() },
    });
  }
});

for (const path of PAGES) {
  test(`撮影 ${path}`, async ({ page }, testInfo) => {
    await useUniqueIp(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    // TOPの新着マーキーは右端から流れてくるので、文字が枠に入るまで待つ
    if (path === "/") await page.waitForTimeout(4000);
    await page.screenshot({
      path: `${OUT}/${testInfo.project.name}/${fileName(path)}.png`,
      fullPage: true,
    });
  });
}

test("撮影 ディスコグラフィーの詳細ページ（一覧の先頭）", async ({ page }, testInfo) => {
  await useUniqueIp(page);
  await page.goto("/discography/");
  await page.locator("a.discography-list-item").first().click();
  await page.waitForLoadState("networkidle");
  await page.screenshot({
    path: `${OUT}/${testInfo.project.name}/discography-detail.png`,
    fullPage: true,
  });
});

test("撮影 ブロック崩しのプレイ中の連続コマ", async ({ page }, testInfo) => {
  await page.goto("/breakout/");
  await page.locator("#breakout-pause-button").click();
  await page.waitForTimeout(300);
  // ブラウザが画面を描き直すたび（約60回/秒）にキャンバスを記録する。スクショを撮る間隔に左右されないので、
  // 滑らかな動き（毎コマ違う）とカクカクの動き（同じコマが続いてから跳ぶ）を見分けられる。
  const frames = await page
    .locator("#breakout-canvas")
    .evaluate(async (canvas: HTMLCanvasElement) => {
      const urls: string[] = [];
      for (let i = 0; i < 12; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        urls.push(canvas.toDataURL("image/png"));
      }
      return urls;
    });
  frames.forEach((url, i) => {
    writeFileSync(
      `${OUT}/${testInfo.project.name}/breakout-frame-${String(i + 1).padStart(2, "0")}.png`,
      Buffer.from(url.split(",")[1], "base64"),
    );
  });
});
