import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { LevelData } from "../../src/lib/types";

const root = "/lo-trinh/hsk/";
const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state);
const check = (page: Page) => page.getByRole("button", { name: "Kiểm tra", exact: true });

async function profile(page: Page, random = 0.99999) {
  await page.addInitScript(value => {
    Math.random = () => value;
    if (!localStorage.getItem("nopochin-progress")) {
      localStorage.setItem("nopochin-progress", JSON.stringify({ version: 3, state: { onboarded: true, settings: { showPinyin: true }, skipped: { 1: true, 2: true } } }));
    }
  }, random);
}

async function step(page: Page) {
  const tokens = page.getByTestId("order-token");
  const input = page.locator("input[placeholder*='pinyin']");
  if (await input.isVisible()) {
    await input.fill("ni3");
    await check(page).click();
  } else if (await tokens.count()) {
    for (const token of await tokens.all()) await token.click();
    await check(page).click();
  } else {
    await page.locator("button:has(.kbd)").first().click();
  }
  await page.getByRole("button", { name: "Tiếp tục" }).click();
}

test("Pinyin từ chối chữ Hán lẫn đầu vào hỗn hợp, nghe viết vẫn nhận chữ", async ({ page }) => {
  await profile(page, 1128 / 1500);
  await page.goto(root + "1/bai-tap/?bai=1");
  await expect(page.getByRole("heading", { name: /Bài tập/ })).toBeVisible();
  for (let i = 0; i < 4; i++) await step(page);
  const input = page.getByPlaceholder("Gõ pinyin + số", { exact: false });
  await expect(page.getByText("再见", { exact: true })).toBeVisible();
  const previous = await state(page);
  for (const invalid of ["再见", "再見", "再见zai4 jian4"]) {
    await input.fill(invalid);
    await input.press("Enter");
    await check(page).click();
    await expect(page.getByText(/Bài này không nhận chữ Hán/)).toBeVisible();
    expect((await state(page)).xp).toBe(previous.xp);
    expect((await state(page)).activity).toEqual(previous.activity);
  }
  await input.fill(test.info().project.name === "mobile" ? "zài jiàn" : "zai4 jian4");
  await check(page).click();
  await expect(page.getByText(/Chính xác! /)).toBeVisible();
  expect((await state(page)).xp).toBe(previous.xp + 2);
  await page.addInitScript(() => { Math.random = () => 0.99999; });
  await page.goto(root + "1/bai-tap/?bai=1&mode=nghe");
  await page.getByTestId("dictation-ime-input").fill("我");
  await check(page).click();
  await expect(page.getByText(/Chính xác! /)).toBeVisible();
});

test("kiểm tra bảy tệp HSK và Pinyin của 教 trong bài xếp câu", async ({ page, request }) => {
  for (let lv = 1; lv <= 7; lv++) {
    const data = await request.get(`/data/hsk/${lv}.json`);
    expect(data.ok()).toBe(true);
    const expected: LevelData = JSON.parse(readFileSync(`public/data/hsk/${lv}.json`, "utf8"));
    expect((await data.json()).lessons).toEqual(expected.lessons);
  }
  await profile(page, 0.08);
  await page.goto(root + "2/bai-tap/?bai=10");
  const token = page.getByTestId("order-token").filter({ hasText: "教" });
  await expect(token.locator("rt")).toHaveText("jiāo");
});

test("chấp nhận thời gian trước chủ ngữ", async ({ page }) => {
  await profile(page);
  await page.goto(root + "1/bai-tap/?bai=2");
  await expect(page.getByRole("heading", { name: /Bài tập/ })).toBeVisible();
  for (let i = 0; i < 12; i++) await step(page);
  const tokens = page.getByTestId("order-token");
  const order = await tokens.evaluateAll(elements => elements.map(el => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("rt").forEach(x => x.remove());
    return copy.textContent;
  }));
  expect(order.join("")).toBe("我们现在要去睡觉");
  for (const index of [1, 0, ...order.slice(2).map((_, i) => i + 2)]) await tokens.nth(index).click();
  await check(page).click();
  await expect(page.getByText(/Chính xác! /)).toBeVisible();
});

test("đổi từ cao cấp về nhập môn và giữ đúng đích sau tải lại", async ({ page }) => {
  await page.goto("/");
  const dlg = page.getByRole("dialog", { name: "Bắt đầu với NopoChin" });
  const choose = async (tier: RegExp) => {
    const next = dlg.getByRole("button", { name: "Tiếp tục" });
    await dlg.getByRole("button", { name: tier }).click();
    await next.click();
    await dlg.getByRole("button", { name: /Thi HSK/ }).click();
    await next.click();
    await next.click();
    await dlg.getByRole("button", { name: /Để sau/ }).click();
    await expect(dlg).toBeHidden();
  };
  await choose(/Cao cấp/);
  expect((await state(page)).lastLesson.level).toBe(5);
  await page.getByRole("button", { name: "Cài đặt" }).first().click();
  await page.getByRole("button", { name: /Chọn lại trình độ/ }).click();
  await choose(/Tôi mới/);
  await page.reload();
  await expect(page.getByTestId("task-learn")).toHaveAttribute("href", /nhap-mon\/1/);
  expect((await state(page)).lastLesson.level).toBe(1);
  expect((await state(page)).skipped).toEqual({});
});

test("không báo thành công khi tệp bị 503, thử lại và nộp bài 3 cấp khi mất mạng", async ({ page, context }) => {
  test.setTimeout(210000);
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) localStorage.setItem("nopochin-progress", JSON.stringify({ version: 3, state: { onboarded: true } }));
  });
  await page.goto("/");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByRole("button", { name: "Cài đặt" }).first().click();
  const download = page.getByRole("button", { name: /Tải dữ liệu học offline/ });
  await context.route("**/data/hsk/2.json", route => route.fulfill({ status: 503, body: "QA" }), { times: 1 });
  await download.click();
  await expect(page.getByText(/Không tải đủ dữ liệu/)).toBeVisible({ timeout: 35000 });
  await download.click();
  await expect(page.getByText(/Đã tải dữ liệu HSK/)).toBeVisible({ timeout: 95000 });
  const missing: string[] = [];
  page.on("requestfailed", request => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/_next/static/")) missing.push(url.pathname);
  });
  await context.setOffline(true);
  for (const lv of [1, 2, 3]) {
    await page.goto(`${root}${lv}/bai-tap/?bai=1`);
    await expect(page.getByRole("heading", { name: /Bài tập/ })).toBeVisible();
    for (let i = 0; i < 15; i++) await step(page);
    await expect(page.getByText(/Kết quả Bài 1/)).toBeVisible();
    expect((await state(page)).lessons[`h${lv}-l001`].best).toBeDefined();
    await page.evaluate(() => document.fonts.ready.then(() => true));
  }
  expect(missing).toEqual([]);
});

test("nghĩa dài của 地 không đẩy đáp án hoặc nút tiếp tục ra khỏi màn hình", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await profile(page, 34 / 500);
  await page.goto(root + "2/bai-tap/?bai=1");
  await expect(page.getByRole("heading", { name: /Bài tập/ })).toBeVisible();
  await step(page);
  await page.locator("button:has(.kbd)").filter({ hasText: "地" }).click();
  await expect(page.getByText(/trợ từ kết cấu/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByText("3/15")).toBeVisible();
});
