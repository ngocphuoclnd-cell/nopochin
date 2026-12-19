import { test, expect } from "@playwright/test";

const skipOnboarding = async (page: import("@playwright/test").Page) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("nopochin-progress")) {
      localStorage.setItem("nopochin-progress", JSON.stringify({ state: { onboarded: true }, version: 2 }));
    }
  });
};

test.describe("tính năng v3", () => {
  test.beforeEach(async ({ page }) => {
    await skipOnboarding(page);
  });

  test("thi thử HSK 1: làm hết 25 câu, nộp bài, xem kết quả và lưu lịch sử trên Thống kê", async ({ page }) => {
    page.on("dialog", (d) => d.accept());
    await page.goto("/thi-thu/");
    await expect(page.getByRole("heading", { level: 1, name: "Thi thử HSK" })).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu thi HSK 1" }).click();
    await expect(page.getByText("Câu 1/25")).toBeVisible();

    for (let k = 0; k < 25; k++) {
      const opt = page.locator("button:has(.kbd)").first();
      const orderTokens = page.getByTestId("mock-token");
      const hanInput = page.locator("input[placeholder*='Gõ chữ Hán']");
      if (await opt.isVisible()) {
        await opt.click();
      } else if (await orderTokens.count()) {
        const n = await orderTokens.count();
        for (let t = 0; t < n; t++) await orderTokens.nth(t).click();
      } else if (await hanInput.isVisible()) {
        await hanInput.fill("好");
      }
      if (k < 24) {
        await page.getByRole("button", { name: /Câu sau/ }).click();
      } else {
        await page.getByRole("button", { name: /Nộp bài/ }).last().click();
      }
    }

    await expect(page.getByRole("heading", { name: "Kết quả thi thử HSK 1" })).toBeVisible();
    await expect(page.getByText("Xem lại bài làm")).toBeVisible();

    await page.goto("/thong-ke/");
    await expect(page.getByText("Lịch sử thi thử HSK (1)")).toBeVisible();
  });

  test("thi thử HSK 1: hết giờ tự động nộp bài (giả lập đồng hồ)", async ({ page }) => {
    await page.clock.install();
    await page.goto("/thi-thu/");
    await page.getByRole("button", { name: "Bắt đầu thi HSK 1" }).click();
    await expect(page.getByTestId("mock-timer")).toBeVisible();
    await page.clock.fastForward("20:05");
    await expect(page.getByRole("heading", { name: "Kết quả thi thử HSK 1" })).toBeVisible();
  });

  test("ngữ pháp HSK 3 và bài đọc HSK 4–6 hiển thị và tương tác được", async ({ page }) => {
    await page.goto("/lo-trinh/ngu-phap/");
    await expect(page.getByText(/HSK 3 · 20 điểm ngữ pháp/)).toBeVisible();
    await page.goto("/lo-trinh/ngu-phap/ba-xu-tri/");
    await expect(page.getByText("Cấu trúc chính")).toBeVisible();

    await page.goto("/doc/");
    await expect(page.getByRole("heading", { level: 2, name: "HSK 6" })).toBeVisible();
    await page.goto("/doc/hsk6-01-cha-wenhua/");
    await expect(page.getByRole("heading", { level: 1, name: "一杯茶里的两种文化" })).toBeVisible();
    await page.locator("button", { hasText: "茶" }).first().click();
    await expect(page.locator("div.fixed").getByText(/trà|chè/i).first()).toBeVisible();
  });

  test("SEO & PWA: sitemap.xml, robots.txt, opengraph-image trả 200 và Service Worker đăng ký ở bản build", async ({ page }) => {
    const sm = await page.request.get("/sitemap.xml");
    expect(sm.status()).toBe(200);
    const smText = await sm.text();
    expect(smText).toContain("<urlset");
    expect(smText).toContain("/thi-thu");
    expect(smText).toContain("/doc/hsk6-01-cha-wenhua");

    const rb = await page.request.get("/robots.txt");
    expect(rb.status()).toBe(200);
    const rbText = await rb.text();
    expect(rbText).toContain("Disallow: /in/");
    expect(rbText).toContain("Sitemap:");

    const og = await page.request.get("/opengraph-image");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toContain("image/png");

    await page.goto("/");
    const swUrl = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return "";
      const reg = await navigator.serviceWorker.ready;
      return reg.active?.scriptURL ?? "";
    });
    expect(swUrl).toMatch(/\/sw\.js$/);
  });
});
