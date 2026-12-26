import { test, expect } from "@playwright/test";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) localStorage.setItem("nopochin-progress", JSON.stringify({
      version: 3, state: { onboarded: true, lastLesson: { level: 6, lesson: 1 } },
    }));
  });
});

test("P2 · hai bản dịch hoàn tất đúng kỹ năng, không ghi học thẻ", async ({ page }) => {
  await page.route("**/api/ai-tutor/**", route => route.fulfill({ json: {
    source: "gemini", score: 82, feedbackVi: "Đủ ý", notesVi: [], accuracy: 85, fluency: 80, register: 81,
  } }));
  for (const [zh, vi] of [["人工智能改变了世界。", "Trí tuệ nhân tạo đã thay đổi thế giới."], ["这台电脑坏了。", "Máy tính này bị hỏng rồi."]]) {
    await page.goto("/cong-cu/tro-ly-ai/?tab=translate&dir=zh2vi&lv=6&source=" + encodeURIComponent(zh));
    const coach = page.getByTestId("ai-translation-coach");
    await expect(coach.locator("textarea").first()).toHaveValue(zh);
    await coach.locator("textarea").last().fill(vi);
    await coach.getByRole("button", { name: "Chấm bản dịch" }).click();
    await expect(page.getByTestId("translate-result")).toContainText("82/100");
  }
  await page.goto("/");
  await expect(page.getByTestId("task-pron")).toHaveAttribute("data-done", "true");
  await expect(page.getByTestId("task-pron")).toContainText("bản dịch · 2/2");
  await expect(page.getByTestId("task-learn")).toHaveAttribute("data-done", "false");
});

test("P2 · chuyển bản lưu vượt cấp cũ và đếm bài cuối theo dữ liệu", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("nopochin-progress", JSON.stringify({
    version: 3, state: { onboarded: true, skipped: { 2: true }, lastLesson: { level: 1, lesson: 29 },
      lessons: { "h2-l001": { passed: true, stars: 1 }, "h2-l002": { learned: true, best: 0.9, passed: true, stars: 2 } } },
  })));
  await page.reload();
  await expect(page.getByTestId("task-learn")).toContainText("14 từ mới");
  await page.goto("/thong-ke/");
  await expect(page.getByTestId("lesson-totals")).toContainText("Đã học 1 bài · Đã đạt 1 bài");
});

test("P2 · HSK 7–9 thông báo giới hạn, tự đánh giá và lưu kết quả luyện tập", async ({ page }) => {
  await page.goto("/thi-thu/");
  await page.getByRole("button", { name: "HSK 7–9" }).click();
  const scope = page.getByTestId("advanced-scope");
  await expect(scope).toContainText("65 câu trong 90 phút");
  await expect(scope).toContainText("91 câu");
  await expect(scope).toContainText("200 phút");
  const practice = page.getByTestId("advanced-practice");
  for (const name of ["Biên dịch", "Nói", "Viết dài"]) {
    const task = practice.locator(":scope > details").filter({ has: page.getByText(name, { exact: true }) });
    await task.locator("summary").first().click();
    await task.getByRole("textbox").fill("汉语");
    await expect(task).toContainText("2 chữ Hán");
    for (const label of ["Độ chính xác", "Chiều sâu"]) {
      const btn = task.getByRole("group", { name: label }).getByRole("button", { name: "2 · Khá" });
      await btn.click();
      await expect(btn).toHaveAttribute("aria-pressed", "true");
    }
  }
  await page.getByRole("button", { name: /Bắt đầu thi HSK 7–9/i }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Nộp bài" }).first().click();
  await expect(scope).toBeVisible();
  await expect(page.getByText(/Chưa đạt mục tiêu luyện tập/)).toBeVisible();
  await page.goto("/thong-ke/");
  await expect(page.getByText(/0% · Chưa đạt mục tiêu luyện tập/)).toBeVisible();
});

test("P2 · tra 茶 ở 320 px, Tab và Escape giữ từ và vị trí đọc", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/doc/hsk6-01-cha-wenhua/");
  const trigger = page.locator("button[lang=zh]").filter({ hasText: "茶" }).first();
  const panel = page.getByRole("dialog", { name: "Chú giải từ" });
  for (const scale of [100, 200]) {
    await page.evaluate(scale => { document.documentElement.style.fontSize = scale + "%"; }, scale);
    await trigger.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
    await trigger.focus();
    const y = await page.evaluate(() => scrollY);
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("button", { name: "Đóng" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(panel.getByRole("button", { name: "Nghe" })).toBeFocused();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const label of ["Ôn tập", "Từ điển", "Đặt câu AI", "Đóng"]) {
      await page.keyboard.press("Tab");
      await expect(panel.getByText(label, { exact: true }).or(panel.getByLabel(label, { exact: true }))).toBeFocused();
    }
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(y);
  }
});

test.describe("P2 · thu âm bằng thiết bị giả lập", () => {
  test("ghi và phát lại bài nói ở trình duyệt", async ({ page }) => {
    await page.goto("/thi-thu/");
    await page.getByRole("button", { name: "HSK 7–9" }).click();
    const practice = page.getByTestId("advanced-practice");
    await practice.getByText("Nói", { exact: true }).click();
    await practice.getByRole("button", { name: /Ghi âm tối đa/ }).click();
    await expect(practice.getByRole("button", { name: "Dừng ghi" })).toBeVisible();
    await practice.getByRole("textbox", { name: "Nói" }).pressSequentially("nghe lai", { delay: 100 });
    await practice.getByRole("button", { name: "Dừng ghi" }).click();
    const audio = practice.locator("audio");
    await expect(audio).toHaveAttribute("src", /^blob:/);
    await audio.evaluate(async (el: HTMLAudioElement) => { el.muted = true; await el.play(); });
    await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  });
});
