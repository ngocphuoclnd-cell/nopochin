import { describe, expect, it } from "vitest";
import { toChinese, acceptedReadings, phoneToChinese, priceToChinese, timeToChinese, dateToChinese, chineseToNumber } from "@/lib/numbers";
import { buildPairs, PAIR_GROUPS } from "@/lib/minimalPairs";
import { checkOrder, orderQuestion, buildChapterTest } from "@/lib/quiz";
import { parseBackup, makeBackup, useProgress } from "@/store/progress";
import { computeTodayPlan } from "@/lib/todayPlan";
import { hardItems, heatmapDays } from "@/lib/stats";
import { newCard } from "@/lib/srs";
import type { Word } from "@/lib/types";

describe("đọc số tiếng Trung", () => {
  it("số cơ bản và quy tắc 零/十/两", () => {
    expect(toChinese(0)).toBe("零");
    expect(toChinese(10)).toBe("十");
    expect(toChinese(12)).toBe("十二");
    expect(toChinese(20)).toBe("二十");
    expect(toChinese(110)).toBe("一百一十");
    expect(toChinese(101)).toBe("一百零一");
    expect(toChinese(1010)).toBe("一千零一十");
    expect(toChinese(200)).toBe("两百");
    expect(toChinese(200, false)).toBe("二百");
    expect(toChinese(10086)).toBe("一万零八十六");
    expect(toChinese(20000)).toBe("两万");
    expect(toChinese(12345)).toBe("一万两千三百四十五");
    expect(toChinese(100000005)).toBe("一亿零五");
    expect(acceptedReadings(2000)).toEqual(["两千", "二千"]);
  });
  it("chuyển ngược chữ Hán -> số", () => {
    for (const n of [0, 7, 15, 99, 101, 2000, 10086, 12345, 305000, 100000005]) expect(chineseToNumber(toChinese(n))).toBe(n);
  });
  it("điện thoại, giá, giờ, ngày", () => {
    expect(phoneToChinese("0912")).toBe("零九幺二");
    expect(priceToChinese(12.5)).toBe("十二块五");
    expect(priceToChinese(0.8)).toBe("八毛");
    expect(priceToChinese(30)).toBe("三十块");
    expect(timeToChinese(2, 30)).toBe("两点半");
    expect(timeToChinese(8, 15)).toBe("八点一刻");
    expect(timeToChinese(9, 5)).toBe("九点零五分");
    expect(timeToChinese(14, 45, true)).toBe("下午两点四十五分");
    expect(dateToChinese(new Date(2026, 11, 19))).toBe("二〇二六年十二月十九号，星期六");
  });
});

describe("cặp âm dễ nhầm", () => {
  const syl = { zi: { "4": "字" }, zhi: { "4": "志", "1": "知" }, an: { "1": "安" }, ang: { "1": "肮" }, nu: { "3": "努" }, nv: { "3": "女" }, ba: { "1": "八" }, pa: { "1": "趴" } };
  it("ghép đúng cặp cùng thanh", () => {
    expect(buildPairs(syl, PAIR_GROUPS.find((g) => g.id === "z-zh")!)).toEqual([{ a: "zi", b: "zhi", tone: "4", charA: "字", charB: "志" }]);
    expect(buildPairs(syl, PAIR_GROUPS.find((g) => g.id === "an-ang")!)).toHaveLength(1);
    expect(buildPairs(syl, PAIR_GROUPS.find((g) => g.id === "u-v")!)[0]).toMatchObject({ a: "nu", b: "nv" });
    expect(buildPairs(syl, PAIR_GROUPS.find((g) => g.id === "b-p")!)[0]).toMatchObject({ a: "ba", b: "pa" });
  });
});

const w = (i: number, hz: string, tk?: string[]): Word => ({ id: `h1-${i}`, hz, py: "x", pn: "", vi: ["nghĩa " + i], en: [], lv: 1, ex: tk ? [{ zh: tk.join("") + "。", py: "", vi: "câu", tk }] : undefined });

describe("câu sắp xếp & kiểm tra chặng", () => {
  it("chấm câu sắp xếp, bỏ qua dấu câu", () => {
    expect(checkOrder(["我", "是", "学生"], "我是学生。")).toBe(true);
    expect(checkOrder(["是", "我", "学生"], "我是学生")).toBe(false);
  });
  it("xáo trộn token khác thứ tự gốc", () => {
    const q = orderQuestion("q", w(1, "学生"), ["我", "是", "越南", "学生"], "Tôi là học sinh Việt Nam");
    expect(q.tokens).toHaveLength(4);
    expect(q.tokens!.join("")).not.toBe("我是越南学生");
    expect(q.answer).toBe("我是越南学生");
  });
  it("bài kiểm tra chặng có dạng sắp xếp câu khi có dữ liệu", () => {
    const words = Array.from({ length: 30 }, (_, i) => w(i, "字" + i, ["我", "爱", "字" + i]));
    const qs = buildChapterTest(words, 20);
    expect(qs).toHaveLength(20);
    expect(qs.some((q) => q.type === "order")).toBe(true);
  });
});

describe("sao lưu / khôi phục", () => {
  it("từ chối dữ liệu sai định dạng", () => {
    expect(parseBackup(null)).toBeNull();
    expect(parseBackup({ app: "khac", state: {} })).toBeNull();
    expect(parseBackup({ lessons: {}, cards: { x: { due: 1 } }, xp: 0 })).toBeNull();
  });
  it("sao lưu rồi khôi phục giữ nguyên tiến độ", () => {
    useProgress.setState({ xp: 123, cards: { "w:h1-0001": newCard() }, lessons: { "h1-l001": { passed: true, stars: 3 } } });
    const backup = JSON.parse(JSON.stringify(makeBackup(useProgress.getState())));
    useProgress.getState().resetAll();
    expect(useProgress.getState().xp).toBe(0);
    expect(useProgress.getState().importBackup(backup)).toBe(true);
    expect(useProgress.getState().xp).toBe(123);
    expect(useProgress.getState().lessons["h1-l001"].stars).toBe(3);
  });
});

describe("kế hoạch hôm nay & thống kê", () => {
  it("đánh dấu việc đã xong theo hoạt động trong ngày", () => {
    const base = { dueNow: 5, totalCards: 20, nextLesson: { level: 1, lesson: 3 } };
    const t0 = computeTodayPlan({ ...base, today: {} });
    expect(t0.filter((t) => t.done)).toHaveLength(0);
    expect(t0[1].href).toBe("/lo-trinh/hsk/1/hoc/?bai=3");
    const t1 = computeTodayPlan({ ...base, dueNow: 0, today: { learn: 1, read: 1, speak: 4, pron: 6 } });
    expect(t1.every((t) => t.done)).toBe(true);
    const fresh = computeTodayPlan({ dueNow: 0, totalCards: 0, nextLesson: { level: 1, lesson: 1 } });
    expect(fresh[0].done).toBe(false);
  });
  it("từ khó và lưới hoạt động", () => {
    const c = newCard();
    expect(hardItems({ a: { ...c, lapses: 5 }, b: { ...c, lapses: 1 }, d: { ...c, lapses: 3 } })).toEqual(["a", "d"]);
    const g = heatmapDays(12, new Date(2026, 11, 19));
    expect(g).toHaveLength(12);
    expect(g[11][5].key).toBe("2026-12-19"); // thứ 7
    expect(g[11][6].future).toBe(true);
  });
});
