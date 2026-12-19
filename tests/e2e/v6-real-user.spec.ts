import { test, expect } from "@playwright/test";

test.describe("NopoChin v3.4 — Hành trình người dùng thực tế toàn diện", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("nopochin-progress")) {
        localStorage.setItem(
          "nopochin-progress",
          JSON.stringify({
            state: { onboarded: true },
            version: 3,
          }),
        );
      }
    });
  });

  test("Tốt nghiệp 7 ngày Nhập môn -> Trang chủ đồng bộ Bài 1 (không bị Bài 0) -> Đỗ Bài 1 tự nhảy Bài 2", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const lessons: Record<string, { passed: boolean }> = {};
      for (let d = 1; d <= 7; d++) lessons[`starter-${d}`] = { passed: true };
      localStorage.setItem(
        "nopochin-progress",
        JSON.stringify({
          state: {
            onboarded: true,
            lastLesson: { level: 1, lesson: 0 }, // giả lập dữ liệu cũ bị Bài 0
            lessons,
            settings: {
              beginnerMode: true,
              showPinyin: true,
              toneColors: true,
              traditional: false,
              frontSide: "zh",
              font: "md",
              theme: "light",
              dailyGoal: 50,
              rate: 0.9,
            },
          },
          version: 3,
        }),
      );
    });
    await page.reload();
    await expect(page.getByRole("link", { name: /Học tiếp HSK 1 · Bài 1/ })).toBeVisible();

    // Mở ?bai=0 vẫn tải đúng Bài 1 không bị trang trắng
    await page.goto("/lo-trinh/hsk/1/hoc/?bai=0");
    await expect(page.getByText(/HSK 1 · Bài 1/)).toBeVisible();
    await page.getByRole("button", { name: /Lật thẻ/ }).click();
    // Chiết tự hiện sẵn ngay mặt sau khi lật thẻ
    await expect(page.getByText("Chiết tự")).toBeVisible();

    // Sau khi đỗ Bài 1, quay lại Trang chủ phải tự nhảy sang Bài 2
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
      raw.state.lessons["h1-l001"] = { learned: true, passed: true, stars: 3, best: 1 };
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Học tiếp HSK 1 · Bài 2/ })).toBeVisible();
  });

  test("Từ điển tra Hán Việt & Pinyin dấu thanh, Bộ lọc 95 điểm Ngữ pháp, Popover Giao tiếp & Escape đóng Modal", async ({ page }) => {
    // 1. Từ điển tra bằng Hán Việt "nhĩ hảo" ra ngay 你好
    await page.goto("/cong-cu/tu-dien/?q=nhĩ hảo");
    await expect(page.getByText("你好").first()).toBeVisible({ timeout: 15_000 });

    // 2. Bộ lọc & tìm kiếm trang Ngữ pháp
    await page.goto("/lo-trinh/ngu-phap/");
    await expect(page.getByTestId("grammar-filters")).toBeVisible();
    await page.getByLabel("Tìm kiếm điểm ngữ pháp").fill("把");
    await expect(page.getByRole("link", { name: /把/ }).first()).toBeVisible();

    // 3. Bài giao tiếp có mẫu câu 您好 và chạm từ mở Popover giải nghĩa
    await page.goto("/giao-tiep/chao-hoi/");
    await expect(page.getByText("Xin chào ngài / thầy cô!")).toBeVisible();
    await page.locator("button", { hasText: "您" }).first().click();
    await expect(page.getByRole("button", { name: "Đóng chú giải từ" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Đóng chú giải từ" })).toBeHidden();

    // 4. Đóng Cài đặt và hộp thoại Tài khoản bằng phím Escape
    await page.getByRole("button", { name: "Cài đặt" }).click();
    await expect(page.getByText("Chọn lại trình độ & lộ trình học")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Chọn lại trình độ & lộ trình học")).toBeHidden();

    const loginBtn = page.getByRole("button", { name: "Đăng nhập đồng bộ" });
    if (await loginBtn.isVisible().catch(() => false)) {
      await loginBtn.click();
      await expect(page.getByRole("dialog", { name: "Tài khoản & Đồng bộ" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Tài khoản & Đồng bộ" })).toBeHidden();
    }
  });
});
