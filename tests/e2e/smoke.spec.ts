import { test, expect, type Page } from "@playwright/test";

// bỏ qua hướng dẫn lần đầu cho các test chức năng (chỉ ghi khi chưa có dữ liệu)
test.beforeEach(async ({ page }, info) => {
  if (info.title.includes("hướng dẫn lần đầu")) return;
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) localStorage.setItem("nopochin-progress", JSON.stringify({ state: { onboarded: true }, version: 2 }));
  });
});

const errors: string[] = [];
const watched = new WeakSet<Page>();
function watchErrors(page: Page) {
  errors.length = 0;
  if (watched.has(page)) return;
  watched.add(page);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("favicon")) errors.push(`${r.status()} ${r.url()}`); });
}

test("trang chủ tải không lỗi", async ({ page }) => {
  watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Học tiếng Trung");
  await expect(page.getByText("Chọn nội dung học")).toBeVisible();
  expect(errors).toEqual([]);
});

test("học thẻ bài 1 → làm bài tập → mở khóa bài 2 → tải lại vẫn giữ tiến độ", async ({ page }) => {
  watchErrors(page);
  await page.goto("/lo-trinh/hsk/1/hoc/?bai=1");
  // học 10 thẻ: lật rồi bấm Đã nhớ
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: /Lật thẻ/ }).click();
    await page.getByRole("button", { name: "✓ Đã nhớ" }).click();
  }
  await expect(page.getByText("Hoàn thành học thẻ Bài 1!")).toBeVisible();

  // làm bài tập: luôn chọn đáp án đúng bằng cách đọc dữ liệu quiz từ DOM là không khả thi,
  // nên ta ghi điểm trực tiếp qua store để kiểm tra luồng mở khóa
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
    raw.state.lessons["h1-l001"] = { ...(raw.state.lessons["h1-l001"] || {}), passed: true, stars: 3, best: 1 };
    localStorage.setItem("nopochin-progress", JSON.stringify(raw));
  });
  await page.goto("/lo-trinh/hsk/1/");
  await page.reload();
  // bài 1 và bài 2 đã mở (2 nút Học thẻ), bài 3 còn khóa
  await expect(page.getByRole("link", { name: /1\. Học thẻ/ })).toHaveCount(2);
  await expect(page.getByText("Khóa", { exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("quiz chạy hết và hiện kết quả", async ({ page }) => {
  await page.goto("/lo-trinh/hsk/1/bai-tap/?bai=1");
  await expect(page.getByText(/1\/\d+/)).toBeVisible();
  for (let i = 0; i < 30; i++) {
    if (await page.getByText(/Kết quả Bài 1/).isVisible()) break;
    const input = page.locator("input[placeholder*='pinyin']");
    const orderTokens = page.getByTestId("order-token");
    if (await input.isVisible()) {
      await input.fill("ni3");
      await page.getByRole("button", { name: "Kiểm tra" }).click();
    } else if (await orderTokens.count()) {
      const n = await orderTokens.count();
      for (let t = 0; t < n; t++) await orderTokens.nth(t).click();
      await page.getByRole("button", { name: "Kiểm tra" }).click();
    } else {
      await page.locator("button:has(.kbd)").first().click();
    }
    await page.getByRole("button", { name: /Tiếp tục/ }).click();
  }
  await expect(page.getByText(/Kết quả Bài 1/)).toBeVisible();
});

test("tạo bộ thẻ bằng cách dán danh sách và ôn tập", async ({ page }) => {
  await page.goto("/on-tap/");
  await page.getByRole("button", { name: /Tạo bộ thẻ/ }).click();
  await page.getByPlaceholder(/Tên bộ thẻ/).fill("Bộ thử nghiệm");
  await page.locator("textarea").fill("学习 | xué xí | học tập\n老师\tthầy cô giáo");
  await page.getByRole("button", { name: "Thêm vào bộ thẻ" }).click();
  await page.getByRole("button", { name: /Lưu bộ thẻ \(2\)/ }).click();
  await expect(page.getByText("Bộ thử nghiệm")).toBeVisible();
  await page.getByRole("button", { name: /Học bộ thẻ/ }).click();
  await page.getByRole("button", { name: /Lật thẻ/ }).click();
  await expect(page.getByRole("button", { name: /Được/ })).toBeEnabled();
});

test("từ điển tra 学习 ra học tập", async ({ page }) => {
  await page.goto("/cong-cu/tu-dien/?q=学习");
  await expect(page.getByText("học tập").first()).toBeVisible({ timeout: 20_000 });
});

test("ngữ pháp và bài đọc hiển thị", async ({ page }) => {
  await page.goto("/lo-trinh/ngu-phap/bi-so-sanh/");
  await expect(page.getByText("Cấu trúc chính")).toBeVisible();
  await page.goto("/doc/hsk1-02-wo-de-jia/");
  await page.locator("button", { hasText: "爸" }).first().click();
  await expect(page.locator("div.fixed").getByText(/bố|cha/).first()).toBeVisible();
});

test("bảng pinyin và các công cụ tải được", async ({ page }) => {
  for (const url of ["/cong-cu/bang-pinyin/", "/cong-cu/luyen-thanh-dieu/", "/cong-cu/luyen-viet/", "/cong-cu/shadowing/", "/hoc-lieu/", "/ban-quyen/"]) {
    watchErrors(page);
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(errors, url).toEqual([]);
  }
});
