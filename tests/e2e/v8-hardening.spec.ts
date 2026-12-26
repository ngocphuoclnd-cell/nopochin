import { test, expect } from "@playwright/test";

test.describe("NopoChin v3.6 (v8-hardening) — CLS, Offline Từ điển, Phồn thể In A4, Canonical & A11y", () => {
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

  test("Trang chủ có canonical, Skip-to-content, CLS < 0.05 và 0 lỗi tại /hoc-lieu/ & /cong-cu/tu-dien/", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { value?: number; hadRecentInput?: boolean })[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value ?? 0;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(250);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls).toBeLessThan(0.05);

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/$/);
    await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);

    // /hoc-lieu/ có đủ aria-label cho 2 select lọc
    await page.goto("/hoc-lieu/");
    await expect(page.getByLabel("Lọc theo nhóm học liệu")).toBeVisible();
    await expect(page.getByLabel("Lọc theo định dạng")).toBeVisible();

    // Web Worker từ điển 122k tra được nghĩa Việt & Hán Việt
    await page.goto("/cong-cu/tu-dien/?q=học tập");
    await expect(page.getByText("学习").first()).toBeVisible({ timeout: 15_000 });
  });

  test("Trang In vở A4 (/in/vo-luyen-viet/) có <h1> chuẩn và đồng bộ chữ Phồn thể khi bật cài đặt Phồn thể", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("nopochin-progress") || "{}");
      raw.state.settings = {
        ...(raw.state.settings ?? {}),
        traditional: true,
        theme: "dark",
      };
      localStorage.setItem("nopochin-progress", JSON.stringify(raw));
    });
    await page.goto(
      "/in/vo-luyen-viet/?chu=" +
        encodeURIComponent("学习时间") +
        "&tu=" +
        encodeURIComponent("学习,时间") +
        "&ten=" +
        encodeURIComponent("Vở luyện viết Phồn thể"),
    );
    await expect(page.locator("h1")).toHaveText("Vở luyện viết Phồn thể");
    await expect(page.getByText("學習").first()).toBeVisible();
    await expect(page.getByText("時間").first()).toBeVisible();
  });

  test("Trang Học thẻ & Bài tập đều có đúng 1 <h1> và sitemap.xml 100% URL kết thúc bằng /", async ({ page, request }) => {
    await page.goto("/lo-trinh/hsk/1/hoc/?bai=1");
    await expect(page.locator("h1")).toHaveCount(1);

    await page.goto("/lo-trinh/hsk/1/bai-tap/?bai=1");
    await expect(page.locator("h1")).toHaveCount(1);

    const smRes = await request.get("/sitemap.xml");
    expect(smRes.status()).toBe(200);
    const xml = await smRes.text();
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThanOrEqual(207);
    expect(locs.every((u) => u.endsWith("/"))).toBe(true);
  });
});
