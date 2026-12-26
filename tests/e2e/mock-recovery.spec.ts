import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("thi thử có thể tải lại sau lỗi dữ liệu mà không ghi tiến độ hoặc đổi cấp giữa chừng", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/thi-thu/");
  const start = page.getByRole("button", { name: /Bắt đầu thi/ });
  const timer = page.getByTestId("mock-timer");
  const warning = page.getByRole("alert").filter({ hasText: "Không thể tạo đề" });
  const otherLevel = page.getByRole("button", { name: "HSK 2", exact: true });
  const state = () => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("nopochin-progress") ?? "{}").state ?? {};
    return { xp: s.xp ?? 0, activity: s.activity ?? {}, lessons: s.lessons ?? {} };
  });

  await expect(start).toBeEnabled();
  const before = await state();
  await page.route("**/data/mock-src.json", route => route.fulfill({ status: 503, body: "Unavailable" }), { times: 1 });
  await start.click();
  await expect(warning).toBeVisible();
  await expect(start).toBeEnabled();
  await expect(timer).toHaveCount(0);
  await expect(otherLevel).toBeEnabled();

  await otherLevel.click();
  await expect(warning).toHaveCount(0);
  await page.route("**/data/hsk/2.json", route => route.abort(), { times: 1 });
  await start.click();
  await expect(warning).toBeVisible();
  expect(await state()).toEqual(before);

  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/data/mock-src.json", async route => {
    await gate;
    await route.continue();
  }, { times: 1 });
  await start.click();
  try {
    await expect(page.getByRole("button", { name: "HSK 1", exact: true })).toBeDisabled();
    await expect(warning).toHaveCount(0);
  } finally {
    release();
  }
  await expect(timer).toBeVisible();
  expect(errors).toEqual([]);
});

test("thi thử hủy yêu cầu treo và giữ kết quả nếu tạo đề mới thất bại", async ({ page }) => {
  await page.clock.install();
  await page.goto("/thi-thu/");
  const start = page.getByRole("button", { name: /Bắt đầu thi/ });
  const warning = page.getByRole("alert").filter({ hasText: "Không thể tạo đề" });
  const timer = page.getByTestId("mock-timer");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/data/mock-src.json", async route => {
    await gate;
    await route.abort();
  }, { times: 1 });
  const requested = page.waitForRequest("**/data/mock-src.json");
  await start.click();
  await requested;
  try {
    await page.clock.fastForward(61_000);
    await expect(warning).toBeVisible();
    await expect(start).toBeEnabled();
    await expect(timer).toHaveCount(0);
  } finally {
    release();
  }

  await start.click();
  await expect(timer).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: /Nộp bài/ }).first().click();
  const results = page.getByRole("heading", { name: /Kết quả thi thử/ });
  await expect(results).toBeVisible();
  const progress = () => page.evaluate(() => localStorage.getItem("nopochin-progress"));
  const before = await progress();
  const restart = page.getByRole("button", { name: "Làm đề mới" });
  await page.route("**/data/mock-src.json", route => route.fulfill({ body: "not JSON" }), { times: 1 });
  await restart.click();
  await expect(warning).toBeVisible();
  await expect(results).toBeVisible();
  expect(await progress()).toBe(before);
  await restart.click();
  await expect(timer).toBeVisible();
  await expect(warning).toHaveCount(0);
});
