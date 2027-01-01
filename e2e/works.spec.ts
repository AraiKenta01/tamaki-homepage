import { expect, test } from "@playwright/test";
import { linkServiceLabel } from "../src/lib/link-service";
import { useUniqueIp } from "./helpers";

test("TOP・お問い合わせ・ナビからお仕事のページへたどれる", async ({ page }) => {
  await useUniqueIp(page);
  await page.goto("/");
  await expect(page.locator(".site-nav a[href='/works/']")).toHaveText("お仕事");
  await page.getByRole("link", { name: "★お仕事のご依頼はこちら★" }).click();
  await expect(page).toHaveURL(/\/works\/$/);

  await page.goto("/contact/");
  await page.locator(".site-main a[href='/works/#request']").click();
  await expect(page).toHaveURL(/\/works\/#request$/);
  await expect(page.locator("#request")).toBeVisible();
});

test("お仕事のページに仕事の一覧とご依頼の方法がある", async ({ page }) => {
  await useUniqueIp(page);
  await page.goto("/works/");
  // 仕事の中身はCMS次第なので、1件以上あり、どれも仕事名が付いていることだけ確かめる
  const services = page.locator(".works-service");
  expect(await services.count()).toBeGreaterThan(0);
  for (const heading of await services.locator("h3").allTextContents()) {
    expect(heading.replace("■", "").trim()).not.toBe("");
  }
  const request = page.locator("#request");
  await expect(request.locator("h3")).toContainText("ご依頼の方法");
  await expect(request).toContainText("お見積り");
});

test("サンプルのリンクは新しいタブで開き、行き先のサービス名が付く", async ({ page }) => {
  await useUniqueIp(page);
  await page.goto("/works/");
  const links = page.locator("a.works-sample-link");
  for (let i = 0; i < (await links.count()); i++) {
    const link = links.nth(i);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    const href = (await link.getAttribute("href"))!;
    await expect(link.locator("xpath=following-sibling::span[1]")).toHaveText(
      `[${linkServiceLabel(href)}]`,
    );
  }
});

test("サンプルのURLからサービス名を判定する", () => {
  expect(linkServiceLabel("https://soundcloud.com/someone/track")).toBe("SoundCloud");
  expect(linkServiceLabel("https://on.soundcloud.com/abc")).toBe("SoundCloud");
  expect(linkServiceLabel("https://www.instagram.com/reel/abc/")).toBe("Instagram");
  expect(linkServiceLabel("https://youtu.be/abc")).toBe("YouTube");
  expect(linkServiceLabel("https://m.youtube.com/watch?v=abc")).toBe("YouTube");
  expect(linkServiceLabel("https://example.com/")).toBe("外部サイト");
  // 似た名前の別ドメインは外部サイト扱い
  expect(linkServiceLabel("https://notsoundcloud.com/")).toBe("外部サイト");
  // URLとして読めない入力でも落ちない
  expect(linkServiceLabel("SoundCloudに上げた曲")).toBe("外部サイト");
});
