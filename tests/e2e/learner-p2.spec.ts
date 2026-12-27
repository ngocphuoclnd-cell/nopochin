import { expect, test, type Page } from "@playwright/test";
import { LEVELS, lessonId } from "../../src/lib/levels";

const state = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem("nopochin-progress")!).state);
async function profile(page: Page, extra: object = {}) {
  await page.addInitScript(data => {
    if (!localStorage.getItem("nopochin-progress")) localStorage.setItem("nopochin-progress",
      JSON.stringify({ version: 3, state: { onboarded: true, ...data } }));
  }, extra);
}

test("Pinyin đúng hàng, nghe 5 âm khác nhau và lưu qua tải lại", async ({ page }) => {
  await profile(page, { settings: { beginnerMode: true } });
  await page.goto("/");
  await expect(page.getByTestId("task-review")).toHaveAttribute("href", "/cong-cu/so-dem/");
  await page.getByTestId("task-talk").click();
  const table = page.locator("table");
  const cell = (name: string) => table.getByRole("button", { name, exact: true });
  for (const f of ["ü", "üan", "ün"]) for (const initial of ["j", "q", "x"]) {
    const name = initial + f.replace("ü", "u");
    await expect(cell(name)).toHaveCount(1);
    await expect(table.locator(`tr[data-final="${f}"]`)).toContainText(name);
  }
  for (const syllable of ["nu", "nü", "lu", "lü"]) await expect(cell(syllable)).toHaveCount(1);
  let n = 0;
  for (const key of ["ma", "ma", "ba", "pa", "da", "ta"]) {
    await cell(key).click();
    if (n === 0 || key !== "ma") n++;
    await expect(page.getByTestId("heard-count")).toContainText(`${n}/5`, { timeout: 12000 });
  }
  await page.goto("/");
  await expect(page.getByTestId("task-talk")).toHaveAttribute("data-done", "true");
});

test("Bảng Pinyin có đủ ô ngay cả khi không thể tải tệp âm tiết riêng", async ({ page }) => {
  await profile(page);
  await page.route("**/data/syllables.json", route => route.abort());
  await page.goto("/cong-cu/bang-pinyin/");
  await expect(page.locator("table button").first()).toBeVisible();
  expect(await page.locator("table button").count()).toBeGreaterThan(390);
  await expect(page.locator('tr[data-final="ü"]').getByRole("button", { name: "ju", exact: true })).toHaveCount(1);
});

test("Khởi động số đếm chỉ tạo một câu khi chuyển chế độ", async ({ page }) => {
  await profile(page);
  await page.goto("/");
  await page.getByTestId("task-review").click();
  await expect(page.getByPlaceholder(/VD: 42/)).toBeVisible();
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const n = document.querySelector("div.text-5xl.tabular-nums")?.textContent;
      if (n && !document.body.dataset.firstNumber) document.body.dataset.firstNumber = n;
    });
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  await page.getByText("Nhìn → chọn cách đọc").click();
  const display = page.locator("div.text-5xl.tabular-nums");
  await expect(display).toBeVisible();
  const n = Number(await page.locator("body").getAttribute("data-first-number"));
  const digits = "零一二三四五六七八九";
  const answer = (n >= 20 ? digits[Math.floor(n / 10)] : "") + "十" + (n % 10 ? digits[n % 10] : "");
  await page.getByRole("button", { name: answer, exact: true }).click({ timeout: 5000 });
  await expect(page.getByText("Chính xác!", { exact: true })).toBeVisible();
  await expect(display).toHaveText(String(n));
  await page.goto("/");
  await expect(page.getByTestId("task-review")).toHaveAttribute("data-done", "true");
});

test("Chỉ thưởng lần đạt đầu, không đánh dấu ngày kế tiếp", async ({ page }) => {
  await profile(page, { settings: { beginnerMode: true } });
  await page.goto("/lo-trinh/nhap-mon/1/");
  const quiz = page.getByTestId("starter-quiz");
  for (const attempt of [0, 1, 2]) {
    if (attempt) await quiz.getByText("Làm lại bài tập").click();
    const answers = attempt ? [0, 3, 1, 1, 1] : [1, 0, 0, 0, 0];
    for (const [i, choice] of answers.entries()) await quiz.locator("div.grid").nth(i).locator("button").nth(choice).click();
    await page.getByTestId("starter-submit").click();
    await expect(quiz).toContainText(attempt ? "5/5 câu đúng" : "0/5 câu đúng");
    const s = await state(page);
    expect(s.xp).toBe(attempt ? 25 : 0);
    expect(Object.values<{ learn: number }>(s.activity)[0].learn).toBe(attempt ? 1 : 0);
    if (attempt === 2) await expect(quiz).toContainText("không cộng thêm XP");
  }
  await page.goto("/");
  await expect(page.getByTestId("task-learn")).toContainText("Đã đạt mục tiêu bài mới hôm nay");
  await expect(page.getByTestId("task-learn")).toHaveAttribute("href", "/lo-trinh/nhap-mon/2/");
});

test("Từ gần nghĩa có tiêu chí riêng", async ({ page }) => {
  await profile(page, { lastLesson: { level: 5, lesson: 1 }, goal: "hsk" });
  await page.goto("/");
  await page.getByTestId("task-talk").click();
  await page.getByRole("button", { name: /Luyện điền cặp từ/ }).click();
  await page.getByRole("button", { name: "适合", exact: true }).click();
  await expect(page.getByText(/Chính xác!/)).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("task-talk")).toHaveAttribute("data-done", "true");
  expect(Object.values<{ read: number }>((await state(page)).activity)[0].read).toBe(0);
});

test("Đọc Mở cần xác nhận sau khi phân tích", async ({ page }) => {
  await profile(page, { lastLesson: { level: 6, lesson: 1 }, goal: "hsk" });
  await page.goto("/");
  await page.getByTestId("task-talk").click();
  await page.getByTestId("immersion-analyze-btn").click();
  const finish = page.getByRole("button", { name: "Đánh dấu đã đọc" });
  await expect(finish).toBeVisible({ timeout: 15000 });
  expect(Object.keys((await state(page)).activity ?? {})).toHaveLength(0);
  await finish.click();
  await page.goto("/");
  await expect(page.getByTestId("task-talk")).toHaveAttribute("data-done", "true");
});

test("Hồ sơ hoàn thành ưu tiên ôn tập và đề thay vì bài 488", async ({ page }) => {
  const lessons = Object.fromEntries(LEVELS.flatMap(l => Array.from({ length: l.lessonCount }, (_, i) =>
    [lessonId(l.level, i + 1), { learned: true, passed: true, best: 1, stars: 3 }])));
  await profile(page, { lessons, lastLesson: { level: 7, lesson: 488 }, goal: "giao-tiep" });
  await page.goto("/");
  await expect(page.getByTestId("task-learn")).toHaveAttribute("href", "/thi-thu/");
  await expect(page.getByText(/Đã hoàn tất lộ trình · Ôn thẻ/)).toBeVisible();
  await expect(page.getByTestId("task-talk")).toHaveAttribute("href", "/giao-tiep/dam-phan-hop-dong-quoc-te/");
  await expect(page.getByTestId("task-talk")).toContainText("giao tiếp");
  await expect(page.locator('a[href*="bai=488"]')).toHaveCount(0);
});

test("Đề cương, thẻ bổ sung và 2 cách đọc có lịch ôn riêng", async ({ page }) => {
  await profile(page);
  await page.goto("/lo-trinh/");
  const deck = page.getByTestId("syllabus");
  await deck.getByRole("button", { name: /Học thẻ bổ sung/ }).click();
  await expect(deck).toContainText("1/839");
  await deck.getByLabel("Cấp đề cương").selectOption("7");
  await expect(deck).toContainText("1/686");
  const card = page.getByTestId("syllabus-card");
  for (const [no, text] of [["147", "xin chào"], ["67", "hái"], ["678", "huán"]]) {
    await deck.getByLabel("Tra đề cương").fill(no);
    await card.getByText("Xem nghĩa").click();
    await expect(card).toContainText(text);
    await card.getByText("Thêm vào ôn tập").click();
    await expect(card).toContainText("Đã lưu vào ôn tập");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/on-tap/");
  const saved = page.getByTestId("saved-words-section");
  for (const text of ["你好", "huán", "hái"]) await expect(saved).toContainText(text);
  await saved.getByText("Ôn từ đã lưu").click();
  await expect(page.getByText("0/3", { exact: false }).first()).toBeVisible();
});

test("Xác nhận sau khi trượt câu đầu và đổi lại mốc", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("start-placement-btn").click();
  const quiz = page.getByTestId("placement-quiz");
  await quiz.getByRole("button", { name: /vé tàu hỏa|Bạn đi đâu vậy/ }).click();
  for (const answer of [/[A-D]\.\s*(比|到)$/, /请把这份文件发给王经理。|请把窗户关上。/, /既然…就…|即使…也…/,
    /[A-D]\.\s*(未免|以免)$/, /Xét chuỗi cung ứng|Nhóm tăng kích thước mẫu/, /ga tàu hỏa đi đường nào|nhà vệ sinh ở đâu/]) {
    await quiz.getByRole("button", { name: answer }).click();
  }
  const banner = page.getByTestId("placement-result-banner");
  await expect(banner).toContainText("6/7");
  await expect(banner).toContainText("Gợi ý bắt đầu ở HSK 5");
  await banner.getByText("Tự chọn lại mốc bắt đầu").click();
  await expect(page.getByTestId("start-placement-btn")).toBeVisible();
});

test("Đề nâng cao có câu suy luận theo cặp và lưu lịch sử", async ({ page }) => {
  await profile(page);
  await page.goto("/thi-thu/");
  await page.getByRole("button", { name: "HSK 7–9" }).click();
  const practice = page.getByTestId("advanced-practice");
  await practice.getByText("Diễn đạt lại", { exact: true }).click();
  await practice.getByRole("group", { name: "Mức độ diễn đạt lại" }).getByText("2 · Khá").click();
  await expect(practice).toContainText("Đổi cách nối hai vế");
  await page.getByRole("button", { name: /Bắt đầu thi HSK 7–9/ }).click();
  const prompts = [];
  for (const name of ["28", "29"]) {
    await page.getByRole("button", { name, exact: true }).click();
    prompts.push(await page.getByTestId("inference").innerText());
  }
  expect(prompts[0]).not.toEqual(prompts[1]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("nopochin-mock-recent-7")!).length)).toBeGreaterThan(50);
});

test("Thẻ HSK 3 và 4 có từ loại tiếng Việt", async ({ page }) => {
  await profile(page);
  for (const [lv, text] of [[3, "giới từ · động lượng từ"], [4, "liên từ đẳng lập · trợ từ"]] as const) {
    await page.goto(`/lo-trinh/hsk/${lv}/hoc/?bai=1`);
    await expect(page.getByText(text, { exact: true }).first()).toBeAttached();
  }
});
