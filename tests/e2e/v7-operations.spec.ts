import { test, expect } from "@playwright/test";

test.describe("NopoChin v3.5 (v7-operations) — Responsive, Phồn thể, Ẩn Pinyin, Saved Words & 404", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem("nopochin-progress")) {
        localStorage.setItem(
          "nopochin-progress",
          JSON.stringify({
            state: {
              onboarded: true,
              settings: {
                beginnerMode: false,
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
      }
    });
  });

  test("0 tràn ngang tại 1024×800 Cỡ chữ Lớn, 375×812 (Số đếm & Thanh điệu), 768×1024 (Trang chủ)", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/");
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
      raw.state.settings.font = "lg";
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });
    await page.reload();
    const overflow1024 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(overflow1024).toBe(true);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/cong-cu/so-dem/");
    await expect(page.getByRole("button", { name: "Ngày tháng" })).toBeVisible();
    const overflowSoDem = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(overflowSoDem).toBe(true);

    await page.goto("/cong-cu/luyen-thanh-dieu/");
    await page.getByRole("button", { name: "Đơn âm" }).click();
    const overflowTone = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(overflowTone).toBe(true);

    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    const overflow768 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(overflow768).toBe(true);
  });

  test("Chữ Phồn thể hiển thị đồng bộ & Pinyin Ẩn hoạt động đúng ở Flashcard và Bài đọc", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
      raw.state.settings.traditional = true;
      raw.state.settings.showPinyin = false;
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });

    await page.goto("/lo-trinh/hsk/1/hoc/?bai=1");
    await page.getByRole("button", { name: /Lật thẻ/ }).click();
    await expect(page.getByRole("button", { name: /Hiện gợi ý Pinyin/ })).toBeVisible();
    await expect(page.getByText("Chiết tự")).toBeVisible();

    await page.goto("/doc/hsk1-02-wo-de-jia/");
    await expect(page.locator("article, .card").first()).toBeVisible();
    await expect(page.locator("ruby rt")).toHaveCount(0);
  });

  test("Kho Từ đã lưu trên /on-tap/, mở lại Onboarding từ trang con & /lo-trinh/hsk/8/hoc/ trả 404", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
      raw.state.saved = {
        "s:学习|xue2 xi2": { id: "s:学习|xue2 xi2", hz: "学习", tr: "學習", py: "xué xí", vi: "học tập" },
      };
      raw.state.cards = {
        "s:学习|xue2 xi2": {
          due: new Date().toISOString(),
          stability: 1,
          difficulty: 5,
          elapsed_days: 0,
          scheduled_days: 0,
          learning_steps: 0,
          reps: 0,
          lapses: 0,
          state: 0,
        },
      };
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });
    await page.goto("/on-tap/");
    await expect(page.getByTestId("saved-words-section")).toBeVisible();
    await expect(page.getByTestId("saved-words-section").getByText("学习")).toBeVisible();
    await page.getByRole("button", { name: "Gỡ từ đã lưu 学习" }).click();
    await expect(page.getByTestId("saved-words-section")).toHaveCount(0);

    // Mở lại Onboarding trực tiếp từ trang con /lo-trinh/ rồi đóng bằng Escape
    await page.goto("/lo-trinh/");
    await page.getByRole("button", { name: "Cài đặt" }).click();
    await page.getByRole("button", { name: "Chọn lại trình độ & lộ trình học" }).click();
    const dlg = page.getByRole("dialog", { name: "Bắt đầu với NopoChin" });
    await expect(dlg).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toBeHidden();

    // Route động ngoài 1..7 trả 404 chuẩn
    const res404 = await page.goto("/lo-trinh/hsk/8/hoc/");
    expect(res404?.status()).toBe(404);
  });

  test("Từ điển tra 家 đưa 家 lên #1 & Shadowing ?text=&vi= hiện banner quay lại + nghĩa Việt", async ({ page }) => {
    await page.goto("/cong-cu/tu-dien/?q=家");
    await expect(page.getByText("nhà").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("button .han-sans").first()).toHaveText("家");

    await page.goto("/cong-cu/shadowing/?text=" + encodeURIComponent("你好！") + "&vi=" + encodeURIComponent("Xin chào!"));
    await expect(page.getByRole("link", { name: /Về kho 360 câu mẫu HSK 1–6/ })).toBeVisible();
    await expect(page.getByText("Xin chào!")).toBeVisible();
  });

  test("v3.5.1: Security headers, Phồn thể đồng bộ ở Giải thích & Quiz ngữ pháp, và Tra nhanh Số đếm 202 → 二百零二", async ({ page }) => {
    const res = await page.goto("/");
    const headers = res?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("microphone=(self)");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");

    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
      raw.state.settings.traditional = true;
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });
    await page.goto("/lo-trinh/ngu-phap/ba-xu-tri/");
    await expect(page.locator("li", { hasText: "我把作業做完了" })).toBeVisible();
    await expect(page.getByText("我把衣服沒洗乾淨")).toBeVisible();

    await page.goto("/cong-cu/so-dem/");
    await page.getByTestId("number-converter-input").fill("202");
    await expect(page.getByTestId("number-converter-output")).toContainText("兩百零二");
  });
});
