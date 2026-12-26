import { test, expect } from "@playwright/test";

test.describe("NopoChin v4.0 (v9-max-level) — Trải nghiệm toàn trình Từ Số 0 → Max Level HSK 9", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      try {
        const cur = localStorage.getItem("nopochin-progress");
        if (!cur) {
          localStorage.setItem(
            "nopochin-progress",
            JSON.stringify({ state: { onboarded: true, xp: 10 }, version: 0 }),
          );
        }
      } catch {
        // ignore
      }
    });
  });

  test("Phòng Đọc Mở (/doc/tu-nhap/) nạp văn bản mẫu, tách từ 122k, hiển thị hồ sơ HSK và mở popover lưu FSRS", async ({ page }) => {
    await page.goto("/doc/tu-nhap/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Phòng Đọc Mở");
    await page.getByTestId("immersion-analyze-btn").click();
    await expect(page.getByTestId("immersion-profile")).toBeVisible({ timeout: 15000 });

    const readerTokens = page.getByTestId("immersion-reader-text").locator("button");
    await expect(readerTokens.first()).toBeVisible({ timeout: 15000 });
    await readerTokens.first().click();

    await expect(page.getByTestId("immersion-word-popover")).toBeVisible();
    await page.getByTestId("immersion-save-word").click();
    await expect(page.getByTestId("immersion-save-word")).toContainText("Đã lưu");
  });

  test("Phân biệt Từ đồng nghĩa & Văn viết (/cong-cu/tu-dong-nghia/) hoạt động đủ 3 tab & bài tập điền khuyết", async ({ page }) => {
    await page.goto("/cong-cu/tu-dong-nghia/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Từ đồng nghĩa");
    await expect(page.getByTestId("synonym-list")).toBeVisible();

    await page.getByTestId("syn-tab-written").click();
    await expect(page.getByTestId("written-upgrades")).toBeVisible();

    await page.getByTestId("syn-tab-quiz").click();
    const quizBox = page.getByTestId("synonym-quiz");
    await expect(quizBox).toBeVisible();
    await quizBox.locator("button.han").first().click();
    await expect(quizBox.getByRole("button", { name: /Câu tiếp theo/i })).toBeVisible();
  });

  test("Ngữ pháp HSK 7–9 (110 chuyên đề) & Thi thử HSK 7–9 mở khóa hoạt động trơn tru", async ({ page }) => {
    await page.goto("/lo-trinh/ngu-phap/");
    await page.getByRole("button", { name: "HSK 7–9" }).click();
    await expect(page.getByText("鉴于", { exact: false }).first()).toBeVisible();

    await page.goto("/thi-thu/");
    await page.getByRole("button", { name: "HSK 7–9" }).click();
    await expect(page.getByText("90 phút", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Bắt đầu thi HSK 7–9/i }).click();
    await expect(page.getByRole("button", { name: /Nộp bài/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Nghe 听力/).first()).toBeVisible();
  });

  test("Trợ lý AI 4 Xưởng (/cong-cu/tro-ly-ai/): Biên dịch, Viết luận HSK 6/7–9 & Nhập vai rảnh tay", async ({ page }) => {
    await page.route("**/api/ai-tutor/**", (route) => route.abort());
    await page.goto("/cong-cu/tro-ly-ai/");

    // Tab 3: Biên - Phiên dịch
    await page.getByTestId("ai-tab-translate").click();
    await expect(page.getByTestId("ai-translation-coach")).toBeVisible();
    await page.getByTestId("translate-input").fill("昨晚我把那本书放在客厅的桌子上了。");
    await page.getByTestId("translate-submit").click();
    await expect(page.getByTestId("translate-result")).toBeVisible();

    // Tab 4: Viết luận & Tóm tắt HSK 6 / 7-9
    await page.getByTestId("ai-tab-essay").click();
    await expect(page.getByTestId("ai-essay-studio")).toBeVisible();
    await page.getByTestId("essay-input").fill(
      "随着人工智能技术的发展，人们的工作效率显著提高。然而，我们仍然需要保持独立思考和批判性思维能力。此外，制定合理的使用规范也十分必要。综上所述，合理利用人工智能才能带来长远价值。",
    );
    await page.getByTestId("essay-submit").click();
    await expect(page.getByTestId("essay-result")).toBeVisible();

    // Tab 2: Nhập vai HSK 1-9 có chế độ rảnh tay
    await page.getByTestId("ai-tab-roleplay").click();
    await expect(page.getByTestId("roleplay-handsfree-toggle")).toBeVisible();
  });

  test("Đo cao độ Thanh điệu & Cụm biến điệu 2–3 âm tiết (/cong-cu/luyen-thanh-dieu/)", async ({ page }) => {
    await page.goto("/cong-cu/luyen-thanh-dieu/");
    await page.getByTestId("pitch-mode-sandhi").click();
    await expect(page.getByTestId("pitch-sandhi-panel")).toBeVisible();
    await expect(page.getByTestId("pitch-sandhi-panel")).toContainText("你好");
  });
});
