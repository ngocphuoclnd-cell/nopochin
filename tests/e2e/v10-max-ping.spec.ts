import { test, expect } from "@playwright/test";

test.describe("NopoChin v4.5 (v10-max-ping) — Chẩn đoán 60s, Cầu nối AI 1 chạm, Cram FSRS & Reflow 320px", () => {
  test("Bài Chẩn đoán Định vị 60 giây trong Onboarding mở khóa đúng HSK 1–5 và đổi TodayPlan sang Chặng 3 C1–C2", async ({ page }) => {
    await page.goto("/");
    const dlg = page.getByRole("dialog", { name: "Bắt đầu với NopoChin" });
    await expect(dlg).toBeVisible();

    await page.getByTestId("start-placement-btn").click();
    await expect(page.getByTestId("placement-quiz")).toBeVisible();
    // Chọn theo nội dung ở cả hai bộ đề, độc lập với khóa trong mã.
    for (const answer of [
      /ga tàu hỏa đi đường nào|nhà vệ sinh ở đâu/,
      /[A-D]\.\s*(比|到)$/,
      /请把这份文件发给王经理。|请把窗户关上。/,
      /既然…就…|即使…也…/,
      /[A-D]\.\s*(未免|以免)$/,
      /Xét chuỗi cung ứng|Nhóm tăng kích thước mẫu/,
    ]) {
      await page.getByTestId("placement-quiz").getByRole("button", { name: answer }).click();
    }

    await expect(page.getByTestId("placement-result-banner")).toContainText("6/6");
    await dlg.getByRole("button", { name: /Thi HSK/ }).click();
    await dlg.getByRole("button", { name: "Tiếp tục" }).click();
    await dlg.getByRole("button", { name: "Tiếp tục" }).click();
    await dlg.getByRole("button", { name: /Để sau/ }).click();

    await expect(page.getByTestId("today-plan-stage")).toContainText("Chặng 3");
    await expect(page.getByTestId("today-plan")).toContainText("Đọc Mở");

    // Kiểm tra Bản đồ Chinh phục 7 cấp trên /thong-ke/ đã đánh dấu vượt cấp HSK 1–5
    await page.goto("/thong-ke/");
    await expect(page.getByTestId("mastery-map")).toBeVisible();
    await expect(page.getByTestId("mastery-map")).toContainText("Đã vượt cấp");
    await expect(page.getByTestId("lesson-totals")).toContainText("Đã học 0 bài · Đã đạt 0 bài · Được miễn 350 bài");
    await expect(page.getByTestId("mastery-map")).toContainText("Gồm bài miễn · 35% (350/1006 bài)");
  });

  test("Cầu nối 1 chạm Đọc Mở -> Tự dịch AI (?tab=translate&source=...) và Đặt câu AI (?tab=sentence&target=...)", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("nopochin-progress", JSON.stringify({ state: { onboarded: true, xp: 30 }, version: 0 }));
    });
    await page.route("**/api/ai-tutor/**", (route) => route.abort());

    // Đi thẳng qua deep link cầu nối Tự dịch AI từ bài đọc
    await page.goto("/cong-cu/tro-ly-ai/?tab=translate&dir=zh2vi&source=%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD%E6%94%B9%E5%8F%98%E4%BA%86%E4%B8%96%E7%95%8C%E3%80%82&lv=6");
    await expect(page.getByTestId("ai-translation-coach")).toBeVisible();
    await expect(page.locator("textarea").first()).toHaveValue("人工智能改变了世界。");

    // Deep link cầu nối Đặt câu AI từ Từ điển / Flashcard
    await page.goto("/cong-cu/tro-ly-ai/?tab=sentence&target=%E9%89%B4%E4%BA%8E&lv=7");
    await expect(page.getByTestId("ai-sentence-coach")).toBeVisible();
    await expect(page.locator('input[placeholder*="Từ vựng"]')).toHaveValue("鉴于");
  });

  test("Kho Ôn tập Chủ động (/on-tap/): mở nút Ôn tăng cường (Cram) ngay cả khi 0 thẻ đến hạn", async ({ page }) => {
    await page.addInitScript(() => {
      const futureDue = new Date(Date.now() + 86400000 * 10).toISOString();
      localStorage.setItem(
        "nopochin-progress",
        JSON.stringify({
          state: {
            onboarded: true,
            xp: 50,
            cards: {
              "s:学习|xue2 xi2": { due: futureDue, stability: 10, difficulty: 5, scheduled_days: 10, learning_steps: 0, reps: 2, lapses: 1, state: 2 },
            },
            saved: {
              "s:学习|xue2 xi2": { id: "s:学习|xue2 xi2", hz: "学习", py: "xué xí", vi: "học tập" },
            },
          },
          version: 0,
        }),
      );
    });

    await page.goto("/on-tap/");
    await expect(page.getByTestId("cram-review-btn")).toBeVisible();
    await page.getByTestId("cram-review-btn").click();
    await expect(page.getByText("Ôn tăng cường (1 thẻ)")).toBeVisible();
  });

  test("WCAG 2.1 AA Reflow: 0 tràn ngang tại 320×568 + Dark Mode + Cỡ chữ Lớn + Phồn thể", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => {
      localStorage.setItem(
        "nopochin-progress",
        JSON.stringify({
          state: {
            onboarded: true,
            xp: 120,
            settings: { showPinyin: true, toneColors: true, traditional: true, frontSide: "zh", font: "lg", theme: "dark", dailyGoal: 50, rate: 0.9 },
          },
          version: 0,
        }),
      );
    });
    for (const r of ["/", "/lo-trinh/ngu-phap/", "/doc/tu-nhap/", "/cong-cu/tro-ly-ai/", "/thong-ke/"]) {
      await page.goto(r);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Overflow tại 320px ở ${r}`).toBe(false);
    }
  });
});
