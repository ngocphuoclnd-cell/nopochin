import { test, expect } from "@playwright/test";
import fs from "node:fs";

const skipOnboarding = async (page: import("@playwright/test").Page) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) localStorage.setItem("nopochin-progress", JSON.stringify({ state: { onboarded: true }, version: 2 }));
  });
};

test("hướng dẫn lần đầu hiện một lần rồi thôi", async ({ page }) => {
  await page.goto("/");
  const dlg = page.getByRole("dialog", { name: "Bắt đầu với NopoChin" });
  await expect(dlg).toBeVisible();
  await dlg.getByRole("button", { name: /Tôi mới bắt đầu/ }).click();
  await dlg.getByRole("button", { name: "Tiếp tục" }).click();
  await dlg.getByRole("button", { name: /Giao tiếp/ }).click();
  await dlg.getByRole("button", { name: "Tiếp tục" }).click();
  await dlg.getByRole("button", { name: /20–30 phút/ }).click();
  await dlg.getByRole("button", { name: "Tiếp tục" }).click();
  await dlg.getByRole("button", { name: /Để sau/ }).click();
  await expect(dlg).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("today-plan")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Bắt đầu với NopoChin" })).toHaveCount(0);
});

test.describe("tính năng v2", () => {
  test.beforeEach(async ({ page }) => { await skipOnboarding(page); });

  test("bài giao tiếp: mẫu câu, hội thoại, nhập vai, bài tập", async ({ page }) => {
    await page.goto("/giao-tiep/");
    await expect(page.getByRole("link", { name: /Hỏi đường/ })).toBeVisible();
    await page.goto("/giao-tiep/hoi-duong-taxi/");
    await expect(page.getByRole("heading", { level: 1, name: /Hỏi đường/ })).toBeVisible();
    await expect(page.getByText("Xin hỏi, ga tàu điện ngầm đi thế nào?")).toBeVisible();
    await page.getByRole("button", { name: "2. Hội thoại" }).click();
    await expect(page.getByText("Văn hóa & cách nói tự nhiên")).toBeVisible();
    await page.getByRole("button", { name: "3. Nhập vai" }).click();
    await expect(page.getByText("Chọn vai của bạn")).toBeVisible();
    await page.getByRole("button", { name: "4. Bài tập" }).click();
    for (let q = 0; q < 3; q++) await page.locator("section .card").first().locator(".grid").nth(q).locator("button").first().click();
    // sắp xếp câu: bấm các token theo thứ tự hiển thị rồi kiểm tra
    for (let k = 0; k < 3; k++) {
      const tokens = page.getByTestId("order-token");
      const n = await tokens.count();
      for (let t = 0; t < n; t++) await tokens.nth(t).click();
      await page.getByRole("button", { name: "Kiểm tra" }).click();
      await page.getByRole("button", { name: /Tiếp tục/ }).click();
    }
    await expect(page.getByText(/Trắc nghiệm \d\/3 · Sắp xếp câu \d\/3/)).toBeVisible();
  });

  test("luyện số và cặp âm trả lời được", async ({ page }) => {
    await page.goto("/cong-cu/so-dem/");
    await page.getByRole("button", { name: "Nhìn → chọn cách đọc" }).click();
    await page.locator(".grid button.han-sans").first().click();
    await expect(page.getByRole("button", { name: /Câu tiếp/ })).toBeVisible();
    await page.goto("/cong-cu/cap-am/");
    await page.getByText("Bạn nghe thấy âm nào?").waitFor();
    await page.locator(".grid.grid-cols-2 button").first().click();
    await expect(page.getByRole("button", { name: /Tiếp/ }).last()).toBeVisible();
  });

  test("kiểm tra chặng, thống kê, in vở", async ({ page }) => {
    await page.goto("/lo-trinh/hsk/1/kiem-tra/?chang=1");
    await expect(page.getByText("Kiểm tra định kỳ · Chặng 1")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await expect(page.getByText(/1\/20/)).toBeVisible();
    await page.goto("/thong-ke/");
    await expect(page.getByTestId("heatmap")).toBeVisible();
    await page.goto("/in/vo-luyen-viet/?chu=学习");
    await expect(page.getByRole("button", { name: /In \/ Lưu PDF/ })).toBeVisible();
    await expect(page.locator("span.han", { hasText: "学" }).first()).toBeVisible();
  });

  test("sao lưu và khôi phục tiến độ", async ({ page }, info) => {
    await page.goto("/");
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress")!);
      raw.state = { ...raw.state, xp: 777, lessons: { "h1-l001": { passed: true, stars: 2 } }, cards: {} };
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });
    await page.reload();
    await page.getByRole("button", { name: "Cài đặt" }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Sao lưu/ }).click()]);
    const file = info.outputPath("backup.json");
    await download.saveAs(file);
    expect(JSON.parse(fs.readFileSync(file, "utf8")).state.xp).toBe(777);
    // xóa rồi khôi phục
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /Xóa/ }).click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state.xp)).toBe(0);
    await page.getByTestId("restore-input").setInputFiles(file);
    await expect(page.getByText("✓ Đã khôi phục tiến độ.")).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state.xp)).toBe(777);
  });

  test("menu Thêm trên điện thoại", async ({ page, isMobile }) => {
    test.skip(!isMobile, "chỉ trên mobile");
    await page.goto("/");
    await page.getByRole("button", { name: "Thêm" }).click();
    await page.getByRole("dialog", { name: "Thêm" }).getByRole("link", { name: /Thống kê/ }).click();
    await expect(page).toHaveURL(/thong-ke/);
  });
});
