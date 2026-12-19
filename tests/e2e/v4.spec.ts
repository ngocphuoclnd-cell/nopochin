import { test, expect } from "@playwright/test";

const skipOnboarding = async (page: import("@playwright/test").Page) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) {
      localStorage.setItem("nopochin-progress", JSON.stringify({ state: { onboarded: true }, version: 3 }));
    }
  });
};

test.describe("tính năng v2.0 hoàn chỉnh toàn diện", () => {
  test.beforeEach(async ({ page }) => {
    await skipOnboarding(page);
  });

  test("công cụ Bộ thủ & Chiết tự: tìm kiếm bộ thủ, xem chữ HSK và trả lời trắc nghiệm", async ({ page }) => {
    await page.goto("/cong-cu/bo-thu/");
    await expect(page.getByRole("heading", { level: 1, name: "Bộ thủ & Chiết tự" })).toBeVisible();
    await page.getByPlaceholder(/Tìm bộ thủ/).fill("chấm thủy");
    await expect(page.getByText(/Thủy \/ Chấm thủy/).first()).toBeVisible();

    await page.getByRole("button", { name: /Trắc nghiệm chiết tự/ }).click();
    await page.locator("button:has(.kbd)").first().click();
    await expect(page.getByRole("button", { name: /Câu tiếp theo/ })).toBeVisible();
  });

  test("bộ lọc đối chiếu HSK 2.0 và tìm từ trong trang Cấp độ", async ({ page }) => {
    await page.goto("/lo-trinh/hsk/1/");
    await page.getByRole("button", { name: "Mới ở HSK 3.0" }).click();
    await expect(page.getByTestId("level-filter-results")).toBeVisible();
    await expect(page.getByTestId("level-filter-results").getByText("Mới 3.0").first()).toBeVisible();
    await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
    await expect(page.getByTestId("level-filter-results")).toHaveCount(0);
  });

  test("thi thử HSK 6, ngữ pháp HSK 6, bài đọc HSK 7–9 và giao tiếp công sở hoạt động đầy đủ", async ({ page }) => {
    await page.goto("/thi-thu/");
    await page.getByRole("button", { name: "HSK 6" }).click();
    await expect(page.getByText("75 phút")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu thi HSK 6" }).click();
    await expect(page.getByText("Câu 1/60")).toBeVisible();

    await page.goto("/lo-trinh/ngu-phap/");
    await expect(page.getByText(/HSK 6 · 12 điểm ngữ pháp/)).toBeVisible();

    await page.goto("/doc/hsk7-01-chengyu-zhihui/");
    await expect(page.getByText("HSK 7–9")).toBeVisible();

    await page.goto("/giao-tiep/phong-van-xin-viec/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
