import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { buildMockTest } from "../../src/lib/mockTest";
import type { LevelData } from "../../src/lib/types";

const state = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress") ?? "{}").state);
async function startExam(page: Page) {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/thi-thu/");
  await page.getByRole("button", { name: "HSK 4", exact: true }).click();
  await page.getByRole("button", { name: /Bắt đầu thi/ }).click();
  await expect(page.getByTestId("mock-timer")).toBeVisible();
}

test("chọn cùng một vị trí không mở khóa cấp nào", async ({ page }) => {
  for (let option = 0; option < 4; option++) {
    await page.goto("/");
    await page.getByTestId("start-placement-btn").click();
    for (let i = 0; i < 6; i++) await page.getByTestId(`placement-opt-${option}`).click();
    await expect(page.getByTestId("placement-result-banner")).toContainText("Nền tảng · HSK 1");
  }
});

test("giữ thứ tự thẻ cần ôn, 9/10 thẻ đã nhớ và chỉ thưởng một lần", async ({ page }) => {
  const study = "/lo-trinh/hsk/1/hoc/?bai=";
  await page.goto(study + "1");
  const progress = page.getByTestId("study-progress");
  const rate = async (key: string) => {
    await page.keyboard.press("Space");
    const remembered = page.getByRole("button", { name: /Đã nhớ/ });
    await expect(remembered).toBeEnabled();
    // Ô pinyin tự nhận focus sau khi lật thẻ. Gửi phím chấm điểm bên ngoài ô nhập.
    await expect(page.getByPlaceholder(/Gõ pinyin để nhớ chủ động/)).toBeFocused();
    await remembered.press(key);
    await expect(page.getByRole("button", { name: /Đã nhớ/ }).and(page.locator(":enabled"))).toHaveCount(0);
  };
  await expect(progress).toHaveText("0/10");
  await rate("1");
  await rate("2");
  const before = (await state(page)).studyDrafts;
  await page.goto(study + "2");
  await expect(page.getByRole("heading", { name: "Bài 2 đang khóa" })).toBeVisible();
  await expect(progress).toHaveCount(0);
  await page.goto(study + "1");
  await expect(progress).toHaveText("1/10");
  expect((await state(page)).studyDrafts).toEqual(before);
  for (let i = 0; i < 8; i++) await rate("2");
  await expect(progress).toHaveText("9/10");
  await page.reload();
  await expect(progress).toHaveText("9/10");
  expect((await state(page)).xp).toBe(0);
  await rate("2");
  await expect(page.getByText(/Hoàn thành học thẻ/)).toBeVisible();
  await expect(page.getByText(/×1/)).toBeVisible();
  expect((await state(page)).studyDrafts).toEqual({});
  await page.getByRole("button", { name: "Học lại", exact: true }).click();
  await expect(progress).toHaveText("0/10");
  await page.reload();
  await expect(progress).toHaveText("0/10");
  expect((await state(page)).xp).toBe(20);
});

for (const auto of [false, true]) {
  test(`nộp trắng ${auto ? "khi hết giờ" : "thủ công"} không tạo hoạt động`, async ({ page }) => {
    if (auto) await page.clock.install();
    await startExam(page);
    if (auto) await page.clock.fastForward(56 * 60_000);
    else await page.getByRole("button", { name: /Nộp bài/ }).first().click();
    await expect(page.getByRole("heading", { name: /Kết quả thi thử/ })).toBeVisible();
    await expect(page.getByText("Bỏ trống", { exact: true })).toHaveCount(50);
    const s = await state(page);
    expect(s).toMatchObject({ xp: 0, activity: {}, reviewsByDay: {}, cards: {} });
    expect(Object.keys(s.lessons)).toHaveLength(1);
  });
}

function mockFor(seed: number) {
  const words = [1, 2, 3, 4].flatMap((lv) => {
    const d: LevelData = JSON.parse(readFileSync(`public/data/hsk/${lv}.json`, "utf8"));
    return d.lessons.flatMap((l) => l.words);
  });
  return buildMockTest(4, words, JSON.parse(readFileSync("public/data/mock-src.json", "utf8")), seed);
}

for (const n of [36, 40]) {
  test(`đạt ${n * 5}/300 giữ kết quả khi tải lại và trong thống kê`, async ({ page }) => {
    test.setTimeout(120_000);
    const seed = 1;
    await page.clock.setFixedTime(new Date(416 * 4294967296 + seed));
    const qs = mockFor(seed);
    await startExam(page);
    for (const q of qs.slice(0, n)) {
      await page.locator("button:has(.kbd)").nth(q.options!.indexOf(q.answer)).click();
      await page.getByRole("button", { name: /Câu sau/ }).click();
    }
    await page.getByRole("button", { name: /Nộp bài/ }).first().click();
    await expect(page.getByText(`${n * 5}/300`, { exact: true })).toBeVisible();
    await expect(page.getByText(/^ĐẠT ·/)).toBeVisible();
    const s = await state(page);
    expect(Object.values(s.activity)).toMatchObject([{ answered: n, correct: n, review: 0 }]);
    expect(s.cards).toEqual({});
    const label = n === 36 ? "60% · Đạt" : "67% · Đạt";
    await page.reload();
    await expect(page.getByText(label)).toBeVisible();
    await page.goto("/thong-ke/");
    await expect(page.getByText(label)).toBeVisible();
  });
}

test("ngoại tuyến khi 429, 503 hoặc mất kết nối không khen câu sai, chấm điểm hay thưởng", async ({ page }) => {
  for (const status of [429, 503, 0]) {
    await page.route("**/api/ai-tutor/**", (r) => status ? r.fulfill({ status, json: {} }) : r.abort(), { times: 1 });
    await page.goto("/cong-cu/tro-ly-ai/");
    const sentence = "我是去学校昨天学生。";
    await page.getByTestId("ai-sentence-input").fill(sentence);
    await page.getByTestId("ai-sentence-submit").click();
    const output = page.getByTestId("ai-sentence-result");
    await expect(output).toContainText("Chưa xác minh");
    await expect(output).not.toContainText("/100");
    await expect(page.getByTestId("ai-sentence-input")).toHaveValue(sentence);
  }
  await page.route("**/api/ai-tutor/**", (r) => r.abort());
  await page.goto("/cong-cu/tro-ly-ai/?tab=translate&dir=vi2zh&source=Tôi%20là%20học%20sinh&ref=我是学生。");
  await page.getByTestId("translate-input").fill("我不是学生。");
  await page.getByTestId("translate-submit").click();
  await expect(page.getByTestId("translate-result")).toContainText("phủ định");
  await expect(page.getByTestId("translate-result")).not.toContainText("/100");
  expect((await state(page))?.xp ?? 0).toBe(0);
});

test("một câu sai chỉ gợi ý ôn, không tác động FSRS cho đến khi học viên chọn lưu", async ({ page }) => {
  const q = mockFor(1)[20];
  await page.clock.setFixedTime(new Date(416 * 4294967296 + 1));
  await startExam(page);
  await page.getByRole("button", { name: "21", exact: true }).click();
  const options = page.locator("button:has(.kbd)");
  await options.nth(q.options!.findIndex((x) => x !== q.answer)).click();
  await page.getByRole("button", { name: /Nộp bài/ }).first().click();
  await expect(page.getByRole("heading", { name: /Kết quả thi thử/ })).toBeVisible();
  const s = await state(page);
  expect(Object.values(s.activity)).toMatchObject([{ answered: 1, review: 0 }]);
  expect(s.cards).toEqual({});
  await page.getByRole("button", { name: /Thêm .* vào lịch ôn/ }).click();
  expect(Object.values((await state(page)).cards)).toMatchObject([{ reps: 0 }]);
});

test("Gemini trả kết quả hợp lệ vẫn hiển thị điểm và cộng XP", async ({ page }) => {
  await page.route("**/api/ai-tutor/**", (r) => r.fulfill({ json: {
    source: "gemini", score: 85, accuracy: 86, fluency: 85, register: 84,
    feedbackVi: "Đã đối chiếu", referenceTarget: "我是学生。", notesVi: [],
  } }));
  await page.goto("/cong-cu/tro-ly-ai/?tab=translate&dir=vi2zh&source=Tôi%20là%20học%20sinh");
  await page.getByTestId("translate-input").fill("我是学生。");
  await page.getByTestId("translate-submit").click();
  await expect(page.getByTestId("translate-result")).toContainText("85/100");
  expect((await state(page)).xp).toBe(8);
});
