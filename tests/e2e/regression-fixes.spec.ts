import { expect, test, type Page } from "@playwright/test";

test.use({ serviceWorkers: "block" });
const root = "/lo-trinh/hsk/1/";
const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state);

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const key = "nopochin-progress";
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ version: 3, state: { onboarded: true } }));
  });
});

test("tab thống kê cũ không ghi đè bài dở, thẻ, XP hoặc bài đã học", async ({ page, context }) => {
  const other = await context.newPage();
  // Simulate a background tab that has not received storage or focus notifications yet.
  await other.addInitScript(() => {
    for (const event of ["storage", "focus"]) window.addEventListener(event, e => e.stopImmediatePropagation(), true);
  });
  await other.goto("/thong-ke/");
  const toggle = other.getByTestId("theme-toggle");
  await expect(toggle).toBeVisible();
  await page.goto(root + "hoc/?bai=1");
  const progress = page.getByTestId("study-progress");
  await expect(progress).toHaveText("0/10");
  for (let i = 1; i <= 10; i++) {
    await page.getByRole("button", { name: /Lật thẻ/ }).click();
    await page.getByRole("button", { name: /Đã nhớ/ }).click();
    await expect(progress).toHaveText(`${i}/10`);
    if (i === 5) {
      await toggle.click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.reload();
      await expect(progress).toHaveText("5/10");
    }
  }
  await expect(page.getByText(/Hoàn thành học thẻ/)).toBeVisible();
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(progress).toHaveText("0/10");
  const saved = await state(page);
  expect(saved.xp).toBe(20);
  expect(Object.keys(saved.cards)).toHaveLength(10);
  expect(saved.lessons["h1-l001"].learned).toBe(true);
  expect(saved.studyDrafts).toEqual({});
});

test("hai tab chấm cùng thẻ chỉ ghi nhận một lần", async ({ page, context }) => {
  await page.goto("/on-tap/");
  await page.evaluate(() => {
    const id = "s:学习|xue2 xi2";
    const card = { due: new Date(0).toISOString(), stability: 0, difficulty: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0 };
    const saved = { [id]: { id, hz: "学习", py: "xué xí", vi: "học tập" } };
    localStorage.setItem("nopochin-progress", JSON.stringify({ version: 3, state: { onboarded: true, saved, cards: { [id]: card } } }));
  });
  const pages = [page, await context.newPage()];
  await Promise.all(pages.map(async tab => {
    await tab.goto("/on-tap/");
    await tab.getByRole("button", { name: /Ôn ngay/ }).click();
    await tab.getByRole("button", { name: /Lật thẻ/ }).click();
    await expect(tab.getByRole("button", { name: /Được/ })).toBeEnabled();
  }));
  await Promise.all(pages.map(tab => tab.getByRole("button", { name: /Được/ }).click()));
  for (const tab of pages) await expect(tab.getByText("Hoàn thành phiên ôn tập!")).toBeVisible();
  const saved = await state(page);
  expect(saved.xp).toBe(1);
  expect(saved.cards["s:学习|xue2 xi2"].reps).toBe(1);
  expect(Object.values(saved.reviewsByDay)).toEqual([1]);
});

for (const path of ["hoc/?bai=1", "bai-tap/?bai=1", "kiem-tra/?chang=1", "vuot-cap/"]) {
  test(`thử lại tại chỗ sau lỗi 503 ở ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/data/hsk/1.json", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.goto(root + path);
    await expect(page.getByRole("alert").filter({ hasText: "kiểm tra kết nối" })).toBeVisible();
    expect((await state(page)).lastLesson).toBeUndefined();
    await page.getByRole("button", { name: "Thử lại" }).click();
    if (path.startsWith("hoc")) await expect(page.getByTestId("study-progress")).toHaveText("0/10");
    else if (path.startsWith("bai-tap")) await expect(page.getByRole("heading", { name: /Bài tập/ })).toBeVisible();
    else await expect(page.getByRole("button", { name: /^Bắt đầu/ })).toBeEnabled();
    expect(errors).toEqual([]);
  });
}

test("học dở vẫn khôi phục được sau mất mạng, JSON hỏng, sai cấu trúc và hết thời gian chờ", async ({ page }) => {
  await page.goto(root + "hoc/?bai=1");
  await page.getByRole("button", { name: /Lật thẻ/ }).click();
  await page.getByRole("button", { name: /Đã nhớ/ }).click();
  await expect(page.getByTestId("study-progress")).toHaveText("1/10");
  const draft = (await state(page)).studyDrafts;
  await page.clock.install();
  let requests = 0;
  await page.route("**/data/hsk/1.json", route => {
    switch (++requests) {
      case 1: return route.abort("internetdisconnected");
      case 2: return route.fulfill({ body: "{", contentType: "application/json" });
      case 3: return route.fulfill({ json: { level: 1, lessons: [] } });
      case 4: return;
      default: return route.continue();
    }
  });
  await page.reload();
  const retry = page.getByRole("button", { name: "Thử lại" });
  for (let i = 1; i <= 4; i++) {
    if (i === 4) {
      await expect.poll(() => requests).toBe(4);
      await page.clock.fastForward(61_000);
    }
    await expect(retry).toBeVisible();
    expect((await state(page)).studyDrafts).toEqual(draft);
    await retry.click();
  }
  await expect(page.getByTestId("study-progress")).toHaveText("1/10");
});

test("liên kết cũ tôn trọng khóa bài cho cả học thẻ và bài tập, trừ khi đã vượt cấp", async ({ page }) => {
  for (const mode of ["hoc", "bai-tap"]) {
    await page.goto(root + mode + "/?bai=2");
    await expect(page.getByRole("heading", { name: "Bài 2 đang khóa" })).toBeVisible();
    expect((await state(page)).lastLesson).toBeUndefined();
  }
  await page.evaluate(() => {
    const key = "nopochin-progress";
    const data = JSON.parse(localStorage.getItem(key)!);
    data.state.skipped = { 1: true };
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: /Bài 2 · Bài tập/ })).toBeVisible();
  await page.goto(root + "hoc/?bai=2");
  await expect(page.getByRole("heading", { name: /Bài 2/ })).toBeVisible();
  await expect(page.getByTestId("study-progress")).toHaveText("0/10");
});

test("tải lại từ điển Pinyin sau lỗi mạng giữ nguyên câu đang gõ", async ({ page }) => {
  // A delayed character table must not block Pinyin suggestions.
  await page.route("**/data/chars.json", () => {});
  await page.route("**/data/dict-core.json", route => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto("/cong-cu/tro-ly-ai/");
  const input = page.getByTestId("ai-sentence-input");
  await input.click();
  await input.pressSequentially("womingtianqubeijing");
  await page.getByRole("button", { name: "Thử tải lại từ điển" }).click();
  await expect(input).toHaveValue("womingtianqubeijing");
  await expect(page.getByTestId("ai-sentence-cand-1")).toContainText("我明天去北京");
  await input.press("Space");
  await expect(input).toHaveValue("我明天去北京");
});

test("xóa thẻ và xóa dữ liệu ở tab khác không làm sống lại tiến độ khi đổi giao diện", async ({ page, context }) => {
  await page.goto("/thong-ke/");
  const tab = await context.newPage();
  await tab.goto("/thong-ke/");
  const toggle = tab.getByTestId("theme-toggle");
  await expect(toggle).toBeVisible();
  await page.evaluate(() => {
    const state = { onboarded: true, xp: 20, notebook: "A", deletedCards: { "w:h1-0001": new Date().toISOString() } };
    localStorage.setItem("nopochin-progress", JSON.stringify({ version: 3, state }));
  });
  await toggle.click();
  await expect.poll(async () => (await state(tab)).settings?.theme).toBe("dark");
  const saved = await state(tab);
  expect(saved.deletedCards["w:h1-0001"]).toBeTruthy();
  expect(saved.cards).toEqual({});
  await page.evaluate(() => localStorage.setItem("nopochin-progress", JSON.stringify({
    version: 3, state: { onboarded: true },
  })));
  await expect(tab.locator("html")).toHaveAttribute("data-theme", "light");
  await toggle.click();
  await expect.poll(async () => (await state(tab))?.settings?.theme).toBe("dark");
  expect((await state(tab)).xp).toBe(0);
  expect((await state(tab)).notebook).toBe("");
});

test("chấm tự do không tự áp đặt chữ 是, vẫn giữ mục tiêu khi chọn bài", async ({ page }) => {
  const submitted: Array<{ sentence: string; target?: string }> = [];
  await page.route("**/api/ai-tutor/**", async route => {
    const body = route.request().postDataJSON();
    submitted.push(body);
    await route.fulfill({ json: {
      source: "gemini", score: 90, isNatural: true, correctedZh: body.sentence,
      correctedPy: "", meaningVi: "", praiseVi: "Đúng cấu trúc",
    } });
  });
  await page.goto("/cong-cu/tro-ly-ai/");
  await expect(page.getByTestId("ai-target-input")).toHaveValue("");
  await page.getByTestId("ai-sentence-input").fill("我每天早上都去公园跑步。");
  await page.getByTestId("ai-sentence-submit").click();
  await expect(page.getByTestId("ai-sentence-result")).toContainText("90/100");
  expect(submitted[0].target).toBeUndefined();
  await page.getByRole("button", { name: "HSK 1 · Câu chữ 是" }).click();
  await expect(page.getByTestId("ai-target-input")).toHaveValue("是");
  await page.getByTestId("ai-sentence-submit").click();
  await expect.poll(() => submitted[1]?.target).toBe("是");
  await page.goto("/cong-cu/tro-ly-ai/?target=把");
  await expect(page.getByTestId("ai-target-input")).toHaveValue("把");
});
