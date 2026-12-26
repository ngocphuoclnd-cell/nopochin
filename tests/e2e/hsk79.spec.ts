import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { LevelData } from "../../src/lib/types";

const level: LevelData = JSON.parse(readFileSync("public/data/hsk/7.json", "utf8"));

test("HSK 7–9 hiển thị đúng từ đích, câu, phiên âm và bản dịch ở đầu, giữa và cuối khóa", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("nopochin-progress", JSON.stringify({
      version: 3, state: { onboarded: true, skipped: { 7: true } },
    }));
  });
  for (const lesson of [17, 242, 487, 488]) {
    const word = level.lessons[lesson - 1].words[0];
    const ex = word.ex![0];
    await page.goto(`/lo-trinh/hsk/7/hoc/?bai=${lesson}`);
    await page.getByRole("button", { name: /Lật thẻ/ }).click();
    const example = page.getByRole("button").filter({ hasText: ex.zh });
    await expect(example.locator("b")).toHaveText(word.hz);
    await expect(example).toContainText(ex.vi!);
    if (await page.getByRole("button", { name: "Hiện Pinyin ví dụ" }).isVisible()) {
      await page.getByRole("button", { name: "Hiện Pinyin ví dụ" }).click();
    }
    await expect(example).toContainText(ex.py);
    await expect(page.getByRole("button", { name: /Đã nhớ/ })).toBeEnabled();
  }
});
