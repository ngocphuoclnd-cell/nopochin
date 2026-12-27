import { test, expect } from "@playwright/test";

test("đăng nhập đồng bộ đám mây: gộp tiến độ khách + mây, đăng xuất xóa máy công cộng, đăng nhập lại khôi phục đủ", async ({ page }) => {
  // Giả lập trạng thái đám mây đang có sẵn từ thiết bị khác (80 XP ngày 17/12 + đã qua bài 2)
  let cloudRow: { user_id: string; state: Record<string, unknown>; revision: number; updated_at: string } | null = {
    user_id: "11111111-2222-3333-4444-555555555555",
    revision: 1,
    updated_at: "2026-12-18T08:00:00.000Z",
    state: {
      version: 3,
      onboarded: true,
      xp: 80,
      xpByDay: { "2026-12-17": 80 },
      reviewsByDay: { "2026-12-18": 6 },
      activity: { "2026-12-18": { answered: 10, correct: 2, review: 6 } },
      contributions: { "2026-12-18": { ["b".repeat(32)]: { answered: 10, correct: 2, review: 6, reviews: 6 } } },
      lessons: { "h1-l002": { learned: true, passed: true, best: 1, stars: 3, updatedAt: "2026-12-17T08:00:00.000Z" } },
      skipped: {},
      cards: {},
      saved: {},
      decks: [],
      notebook: "Ghi chú từ điện thoại",
      notebookUpdatedAt: "2026-12-17T08:00:00.000Z",
    },
  };

  const fakeUser = {
    id: "11111111-2222-3333-4444-555555555555",
    aud: "authenticated",
    role: "authenticated",
    email: "hocvien@nopochin.test",
    user_metadata: { full_name: "Học Viên Nopo" },
  };

  const fakeSession = {
    access_token: "fake-jwt-access-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "fake-refresh-token",
    user: fakeUser,
  };

  let delayNextUpdate = false;
  let uploadStarted = false;
  let releaseUpdate!: () => void;
  const waitForRelease = new Promise<void>(resolve => { releaseUpdate = resolve; });
  let revisionConflict = false;
  let signOutScope: string | null = null;
  await page.route("**/*.supabase.co/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());

    if (url.pathname.includes("/auth/v1/token")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fakeSession) });
    }
    if (url.pathname.includes("/auth/v1/user")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fakeUser) });
    }
    if (url.pathname.includes("/auth/v1/logout")) {
      signOutScope = url.searchParams.get("scope");
      return route.fulfill({ status: 204, body: "" });
    }
    if (url.pathname.includes("/rest/v1/user_progress")) {
      if (req.method() === "GET") {
        const accept = req.headers()["accept"] ?? "";
        const body = accept.includes("vnd.pgrst.object")
          ? JSON.stringify(cloudRow)
          : JSON.stringify(cloudRow ? [cloudRow] : []);
        return route.fulfill({ status: 200, contentType: "application/json", body });
      }
      if (req.method() === "POST" || req.method() === "PATCH") {
        // Simulate a concurrent writer between SELECT and the first guarded UPDATE.
        if (req.method() === "PATCH" && !revisionConflict && cloudRow) {
          revisionConflict = true;
          cloudRow.revision++;
          return route.fulfill({ json: [] });
        }
        if (req.method() === "PATCH" && url.searchParams.get("revision") !== "eq." + cloudRow?.revision) {
          return route.fulfill({ json: [] });
        }
        if (delayNextUpdate) {
          delayNextUpdate = false;
          uploadStarted = true;
          await waitForRelease;
        }
        const payload = JSON.parse(req.postData() ?? "{}");
        const item = Array.isArray(payload) ? payload[0] : payload;
        cloudRow = {
          user_id: item.user_id,
          state: item.state,
          revision: item.revision ?? 2,
          updated_at: new Date().toISOString(),
        };
        return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify([cloudRow]) });
      }
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  // Trạng thái học cục bộ trước khi đăng nhập: 50 XP ngày 18/12 + đã qua bài 1
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded-guest")) {
      sessionStorage.setItem("seeded-guest", "1");
      localStorage.setItem(
        "nopochin-progress",
        JSON.stringify({
          version: 3,
          state: {
            version: 3,
            onboarded: true,
            xp: 50,
            xpByDay: { "2026-12-18": 50 },
            reviewsByDay: { "2026-12-18": 5 },
            activity: { "2026-12-18": { answered: 10, correct: 9, review: 5 } },
            contributions: { "2026-12-18": { ["a".repeat(32)]: { answered: 10, correct: 9, review: 5, reviews: 5 } } },
            lessons: { "h1-l001": { learned: true, passed: true, best: 0.9, stars: 2, updatedAt: "2026-12-18T09:00:00.000Z" } },
            skipped: {},
            cards: {},
            saved: {},
            decks: [],
            notebook: "Ghi chú từ máy tính",
            notebookUpdatedAt: "2026-12-18T09:00:00.000Z",
          },
        }),
      );
    }
  });

  await page.goto("/");
  await expect(page.locator("header")).toContainText("50 XP");

  // 1. Mở hộp thoại Đăng nhập và đăng nhập
  await page.getByRole("button", { name: "Đăng nhập đồng bộ" }).click();
  const dlg = page.getByRole("dialog", { name: "Tài khoản & Đồng bộ" });
  await expect(dlg).toBeVisible();
  await dlg.locator("input[type='email']").fill("hocvien@nopochin.test");
  await dlg.locator("input[type='password']").fill("matkhau123");
  await dlg.getByRole("button", { name: "Đăng nhập & Đồng bộ" }).click();

  // 2. Sau khi đăng nhập: XP gộp 50 + 80 = 130 XP, giữ cả 2 bài học và cả 2 ghi chú sổ tay
  await expect(page.locator("header")).toContainText("130 XP");
  const mergedLocal = await page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state);
  expect(mergedLocal.lessons["h1-l001"]?.passed).toBe(true);
  expect(mergedLocal.lessons["h1-l002"]?.passed).toBe(true);
  expect(mergedLocal.notebook).toContain("Ghi chú từ máy tính");
  expect(mergedLocal.notebook).toContain("Ghi chú từ điện thoại");
  await expect.poll(() => (cloudRow?.state as { xp?: number })?.xp).toBe(130);

  expect(mergedLocal.activity["2026-12-18"]).toMatchObject({ correct: 11, answered: 20, review: 11 });
  expect(mergedLocal.reviewsByDay["2026-12-18"]).toBe(11);
  expect(revisionConflict).toBe(true);
  expect(cloudRow?.state.activity).toEqual(mergedLocal.activity);

  // Keep the page open across a failed background sync, then reconnect without reloading.
  await page.context().setOffline(true);
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.waitForTimeout(2000);
  await page.context().setOffline(false);
  await expect.poll(() => (cloudRow?.state.settings as { theme?: string })?.theme, { timeout: 7000 }).toBe("dark");

  // A second change while the first upload is waiting must also reach the cloud.
  delayNextUpdate = true;
  await page.getByTestId("theme-toggle").click();
  await expect.poll(() => uploadStarted).toBe(true);
  const initialRevision = cloudRow.revision;
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.waitForTimeout(2000);
  releaseUpdate();
  await expect.poll(() => cloudRow?.revision).toBeGreaterThanOrEqual(initialRevision + 2);
  expect((cloudRow.state.settings as { theme?: string }).theme).toBe("dark");

  // 3. Mở lại hộp thoại tài khoản -> chọn xóa tiến độ cục bộ (chế độ máy công cộng) -> Đăng xuất
  await page.getByRole("button", { name: "Tài khoản & trạng thái đồng bộ" }).click();
  await expect(page.getByTestId("auth-user-email")).toHaveText("hocvien@nopochin.test");
  await expect(page.getByTestId("sync-badge-synced")).toBeVisible();
  await dlg.getByRole("button", { name: "Đồng bộ ngay" }).click();
  const success = dlg.getByText("Đã đồng bộ tiến độ mới nhất.", { exact: false });
  await expect(success).toBeVisible();
  await dlg.getByRole("button", { name: "Đóng hộp thoại tài khoản" }).click();
  const account = page.getByRole("button", { name: "Tài khoản & trạng thái đồng bộ" });
  await account.click();
  await expect(success).toHaveCount(0);
  await dlg.getByRole("button", { name: "Đóng hộp thoại tài khoản" }).click();

  // Declining a wipe while offline must keep the session and the unpushed change.
  await page.context().setOffline(true);
  await page.getByTestId("theme-toggle").click();
  await account.click();
  await page.getByRole("checkbox").check();
  let warning = "";
  page.once("dialog", async dialog => {
    warning = dialog.message();
    await dialog.dismiss();
  });
  await dlg.getByRole("button", { name: "Đăng xuất" }).click();
  await expect.poll(() => warning).toContain("chưa đồng bộ");
  await expect(dlg).toBeVisible();
  expect(signOutScope).toBeNull();
  await dlg.getByRole("button", { name: "Đóng hộp thoại tài khoản" }).click();
  await page.context().setOffline(false);
  await expect.poll(() => (cloudRow?.state.settings as { theme: string }).theme).toBe("light");

  // Sign out immediately after editing, before the debounce timer fires.
  await page.getByTestId("theme-toggle").click();
  await account.click();
  await page.getByRole("checkbox").check();
  await dlg.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.locator("header")).toContainText("0 XP");

  await expect.poll(() => signOutScope).toBe("local");
  expect((cloudRow.state.settings as { theme: string }).theme).toBe("dark");

  // 4. Đăng nhập lại trên máy trống -> toàn bộ 130 XP và bài học được kéo từ mây về đầy đủ
  await page.getByRole("button", { name: "Đăng nhập đồng bộ" }).click();
  await dlg.locator("input[type='email']").fill("hocvien@nopochin.test");
  await dlg.locator("input[type='password']").fill("matkhau123");
  await dlg.getByRole("button", { name: "Đăng nhập & Đồng bộ" }).click();
  await expect(page.locator("header")).toContainText("130 XP");

  const restored = await page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state);
  expect(restored.activity).toEqual(mergedLocal.activity);
  expect(restored.contributions).toEqual(mergedLocal.contributions);

  // 5. Đảm bảo không xuất hiện thanh cuộn ngang trên điện thoại 375x812 (kể cả khi trình duyệt có scrollbar 15px = 360px clientWidth)
  await page.setViewportSize({ width: 375, height: 812 });
  const overflowInfo = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  expect(overflowInfo.scrollW).toBeLessThanOrEqual(overflowInfo.clientW);
});
