import { test, expect } from "@playwright/test";

const skipOnboarding = async (page: import("@playwright/test").Page) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) {
      localStorage.setItem("nopochin-progress", JSON.stringify({ state: { onboarded: true }, version: 3 }));
    }
  });
};

test.describe("NopoChin v3.0 — trọn bộ nâng cấp 3 lớp", () => {
  test.beforeEach(async ({ page }) => {
    await skipOnboarding(page);
  });

  test("Lớp 1: Khóa 7 Ngày Nhập Môn, sơ đồ SVG vị trí lưỡi, phòng đo cao độ và vượt bài kiểm tra Ngày 1", async ({ page }) => {
    await page.goto("/lo-trinh/nhap-mon/");
    await expect(page.getByRole("heading", { level: 1, name: "7 Ngày Nhập Môn Tiếng Trung" })).toBeVisible();
    await expect(page.getByTestId("mouth-diagram")).toBeVisible();
    await page.getByRole("tab", { name: "j · q · x" }).click();
    await expect(page.getByText(/Âm mặt lưỡi/)).toBeVisible();

    await page.getByTestId("starter-day-1").click();
    await expect(page.getByTestId("pitch-recorder")).toBeVisible();

    // Trả lời đúng 5 câu hỏi Ngày 1 (đáp án lần lượt: 0, 3, 1, 1, 1)
    const answers = [0, 3, 1, 1, 1];
    const blocks = page.getByTestId("starter-quiz").locator("> div.space-y-5 > div");
    for (let i = 0; i < answers.length; i++) {
      await blocks.nth(i).locator("button").filter({ hasNotText: "Nghe mẫu" }).nth(answers[i]).click();
    }
    await page.getByTestId("starter-submit").click();
    await expect(page.getByText(/5\/5 câu đúng/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Học tiếp Ngày 2/ })).toBeVisible();
  });

  test("Lớp 2: Liên kết chéo Ngữ pháp <-> Từ điển/Chặng HSK & thanh bộ gõ IME chọn chữ Hán đồng âm", async ({ page }) => {
    await page.goto("/lo-trinh/ngu-phap/ba-xu-tri/");
    await expect(page.getByTestId("grammar-vocab-links")).toBeVisible();
    await expect(page.getByTestId("ai-sentence-coach")).toBeVisible();

    await page.goto("/lo-trinh/hsk/1/");
    await expect(page.getByTestId("chapter-cross-links").first()).toBeVisible();

    // Kiểm tra thanh bộ gõ IME trong phần Viết của Thi thử HSK 1
    await page.goto("/thi-thu/");
    await page.getByRole("button", { name: "Bắt đầu thi HSK 1" }).click();
    await page.getByRole("button", { name: "Viết", exact: true }).click();
    // Tìm câu write-hanzi trong phần Viết
    for (let step = 0; step < 5; step++) {
      if (await page.getByTestId("ime-pinyin-input").isVisible()) break;
      await page.getByRole("button", { name: /Câu sau/ }).click();
    }
    await expect(page.getByTestId("ime-pinyin-input")).toBeVisible();
    await page.getByTestId("ime-pinyin-input").fill("yi");
    await expect(page.getByTestId("ime-candidates")).toBeVisible();
    await page.getByTestId("ime-cand-1").click();
    await expect(page.getByTestId("ime-selected")).toBeVisible();
  });

  test("Lớp 3: Trợ lý AI chấm đặt câu bắt lỗi trật tự Việt -> Trung và đối thoại nhập vai HSK", async ({ page }) => {
    await page.goto("/cong-cu/tro-ly-ai/");
    await expect(page.getByRole("heading", { level: 1, name: /Luyện đặt câu & Nhập vai AI/ })).toBeVisible();

    await page.getByTestId("ai-sentence-input").fill("我去北京明天");
    await page.getByTestId("ai-sentence-submit").click();
    await expect(page.getByTestId("ai-sentence-result")).toBeVisible();
    await expect(page.getByTestId("ai-sentence-result")).toContainText("我明天去北京");

    await page.getByTestId("ai-tab-roleplay").click();
    await expect(page.getByTestId("ai-roleplay-chat")).toBeVisible();
    await page.getByTestId("ai-roleplay-input").fill("我想喝一杯少糖奶茶。");
    await page.getByTestId("ai-roleplay-send").click();
    await expect(page.getByTestId("ai-roleplay-chat").getByText("我想喝一杯少糖奶茶。")).toBeVisible();
  });

  test("Giao diện Tối Sơn Mài Đêm: chuyển Sáng/Tối 1 chạm trên Header, bền vững sau F5, rõ nét HSK 7–9 và không tràn ngang ở 375x812", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Tải lại trang: script đồng bộ trong <head> phải giữ nguyên data-theme="dark" ngay lập tức
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Kiểm tra trang Lộ trình: nhãn cấp HSK 7–9 ("Cao cấp") sáng rõ trên nền thẻ tối (không còn đen #2a211c)
    await page.goto("/lo-trinh/");
    const hsk7Card = page.locator("a[href*='/lo-trinh/hsk/7']");
    await expect(hsk7Card).toBeVisible();
    const labelRgb = await hsk7Card.locator("div").filter({ hasText: /^Cao cấp$/i }).first().evaluate((el) => getComputedStyle(el).color);
    expect(labelRgb).not.toBe("rgb(42, 33, 28)");

    // Kiểm tra màn hình di động 375x812 không bị tràn ngang thanh Header khi có thêm nút Sáng/Tối
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("Bộ gõ Pinyin chuẩn bản xứ: ghép cả câu bằng Space, dấu câu 。, chuyển Shift 中/英, lật trang ‹/› và xóa Backspace trực tiếp", async ({ page }) => {
    await page.goto("/cong-cu/tro-ly-ai/");
    const aiInput = page.getByTestId("ai-sentence-input");
    await expect(aiInput).toBeVisible();

    // Đợi kho 30.000 từ khởi động bằng cách gõ thử rồi kiểm tra ghép cả câu
    await aiInput.click();
    await aiInput.pressSequentially("womingtianqubeijing");
    await expect(page.getByTestId("ai-sentence-ime-candidates")).toBeVisible();
    await expect(page.getByTestId("ai-sentence-cand-1")).toContainText("我明天去北京");

    // Bấm Space chọn ứng viên số 1 và gõ dấu "." tự đổi thành "。"
    await aiInput.press(" ");
    await aiInput.press(".");
    await expect(aiInput).toHaveValue("我明天去北京。");

    // Bấm Shift đơn để chuyển sang chế độ 英 (gõ chữ Latinh không bật thanh ứng viên)
    await aiInput.press("Shift");
    await expect(page.getByTestId("ai-sentence-ime-mode")).toHaveText("英");
    await aiInput.pressSequentially("OK");
    await expect(aiInput).toHaveValue("我明天去北京。OK");
    await expect(page.getByTestId("ai-sentence-ime-candidates")).toHaveCount(0);

    // Kiểm tra lật trang đồng âm (= / ›) và xóa lùi Backspace trực tiếp trên 1 dòng tại công cụ Luyện viết
    await page.goto("/cong-cu/luyen-viet/");
    const writeInput = page.getByTestId("writing-ime-input");
    await writeInput.fill("");
    await writeInput.click();
    await writeInput.pressSequentially("shi");
    await expect(page.getByTestId("writing-ime-candidates")).toBeVisible();
    await expect(page.getByTestId("ime-page-indicator")).toContainText("1/");

    await writeInput.press("=");
    await expect(page.getByTestId("ime-page-indicator")).toContainText("2/");
    await writeInput.press("1");
    await expect(writeInput).not.toHaveValue("");
    await writeInput.press("Backspace");
    await expect(writeInput).toHaveValue("");
  });

  test("Hành trình người mới từ số 0: Hero CTA đồng bộ Nhập môn, Bài 1 HSK 1 theo chủ đề chào hỏi, Đọc hiểu có câu hỏi & AI mặc định HSK 1", async ({ page }) => {
    // Giả lập người học chọn chế độ Người mới từ con số 0 (beginnerMode: true)
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(
        "nopochin-progress",
        JSON.stringify({
          state: { onboarded: true, goal: "giao-tiep", settings: { beginnerMode: true, showPinyin: true, toneColors: true, traditional: false, frontSide: "zh", font: "md", theme: "light", dailyGoal: 50, rate: 0.9 } },
          version: 3,
        }),
      );
    });
    await page.reload();
    await expect(page.getByRole("link", { name: /Học tiếp Nhập môn · Ngày 1\/7/ })).toBeVisible();

    // HSK 1 Bài 1 hiển thị chủ đề Chào hỏi & Lịch sự
    await page.goto("/lo-trinh/hsk/1/");
    await expect(page.getByText(/Chào hỏi & Lịch sự/)).toBeVisible();

    // Bài đọc có phần Kiểm tra nhanh đọc hiểu
    await page.goto("/doc/hsk1-01-ni-hao/");
    await expect(page.getByTestId("reading-comprehension")).toBeVisible();

    // Trợ lý AI mở ra khớp mặc định HSK 1
    await page.goto("/cong-cu/tro-ly-ai/");
    await expect(page.getByLabel("Cấp độ HSK")).toHaveValue("1");
  });
});
