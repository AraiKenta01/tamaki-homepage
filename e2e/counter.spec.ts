import { expect, test } from "@playwright/test";
import { useUniqueIp } from "./helpers";

test("来客カウンターは別のIPなら増え、直前と同じIPなら増えない", async ({ page }) => {
  const counter = page.locator("#hit-counter-value");
  const read = async () => Number(await counter.textContent());

  await useUniqueIp(page);
  await page.goto("/");
  await expect(counter).toHaveText(/^\d{6}$/);
  const first = await read();

  await useUniqueIp(page);
  await page.reload();
  await expect(counter).toHaveText(String(first + 1).padStart(6, "0"));

  await page.reload();
  await expect(counter).toHaveText(String(first + 1).padStart(6, "0"));
});
