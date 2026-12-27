import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildQuestion, checkOrder } from "@/lib/quiz";
import { isCorrect } from "@/lib/mockTest";
import { checkPinyin, toNumeric } from "@/lib/pinyin";
import { ORDER_ALTERNATIVES } from "@/lib/sentenceOrder";
import { resolveNextHskTarget } from "@/lib/nextLesson";
import { mergeProgress, compactStateForCloud } from "@/lib/syncMerge";
import { INITIAL_PROGRESS_DATA, snapshot, useProgress, parseBackup } from "@/store/progress";
import type { LevelData } from "@/lib/types";

const words = Array.from({ length: 7 }, (_, i) => {
  const d: LevelData = JSON.parse(readFileSync(`public/data/hsk/${i + 1}.json`, "utf8"));
  return d.lessons.flatMap(l => l.words);
}).flat();
const card = (hz: string) => words.find(w => w.hz === hz)!;

describe("Chấm đúng kỹ năng", () => {
  it("kiểm tra đúng dấu và số", () => {
    for (const input of ["zai4 jian4", "zài jiàn", "zai4jian4"]) expect(checkPinyin(input, card("再见").py)).toBe("exact");
    expect(checkPinyin("zai3 jian4", card("再见").py)).toBe("tone-wrong");
  });
  it("chấp nhận các biến thể đã duyệt, không chấp nhận đảo tùy tiện", () => {
    for (const [answer, alternatives] of Object.entries(ORDER_ALTERNATIVES)) {
      for (const alt of alternatives) {
        expect([...alt].sort()).toEqual([...answer].sort());
        expect(checkOrder([alt], answer + "。")).toBe(true);
        expect(isCorrect({ id: "a", section: "viet", kind: "write-order", answer }, alt)).toBe(true);
        expect(checkOrder([alt.slice(1)], answer)).toBe(false);
      }
    }
    const q = buildQuestion(card("忙"), "order", words.slice(0, 10), 0);
    expect(checkOrder(["昨天", "我", "很", "忙"], q.answer)).toBe(true);
    expect(checkOrder(["昨天", "很", "我", "忙"], q.answer)).toBe(false);
    expect(checkOrder(["经常你出国吗"], "你经常出国吗")).toBe(false);
    expect(checkOrder(["現在我們要去睡覺"], "我们现在要去睡觉")).toBe(true);
  });
  it("đồng nhất thẻ, cách đọc từng từ trong câu và đề", () => {
    const expected = { 只: "zhī", 教: "jiāo", 为: "wèi", 行: "xíng", 假: "jiǎ", 便: "biàn", 朝: "cháo", 折: "zhé", 故: "gù",
      干: "gàn", 量: "liáng", 调: "diào", 尽: "jìn", 卷: "juǎn", 曲: "qǔ", 粘: "zhān", 夹: "jiā", 应: "yīng", 供: "gōng", 勒: "lēi", 佛: "fó", 晃: "huǎng", 壳: "ké", 剥: "bāo" };
    for (const [hz, py] of Object.entries(expected)) {
      const w = card(hz);
      expect(w.py).toBe(py);
      expect(w.pn).toBe(toNumeric(py));
      for (const e of w.ex!) {
        expect(e.py.split(" ")[e.zh.indexOf(hz)], e.zh).toBe(py);
        if (e.tk) expect(e.tk.join("")).toBe(e.zh.replace(/\p{P}/gu, ""));
      }
    }
    const q = buildQuestion(card("教"), "order", words.slice(0, 10), 0);
    expect(q.tokenPy![q.tokens!.indexOf("教")]).toEqual(["jiāo"]);
    expect(card("只").tr).toBe("隻");
    for (const w of words) for (const e of w.ex!) {
      if (/放一天假|休一天假/.test(e.zh)) expect(e.py).toContain("jià");
      if (e.zh.includes("教我怎么填")) expect(e.py).toContain("jiāo");
    }
  });
  it("lựa chọn mới thắng tiến độ xếp lớp cũ khi đồng bộ cả hai chiều", () => {
    useProgress.setState(INITIAL_PROGRESS_DATA);
    try {
      const s = useProgress.getState();
      s.skipLevel(3);
      s.recordQuiz("h2-l001", 1);
      s.addToReview("w:h2-0001");
      s.completeOnboarding("hsk", 30, false, 5);
      const advanced = snapshot(useProgress.getState());
      expect(advanced.skipped).toEqual({ 3: true });
      expect(advanced.lastLesson?.level).toBe(5);
      const stale = { ...advanced, placement: { ...advanced.placement!, at: "2024-01-01T00:00:00Z" }, updatedAt: "2099-01-01T00:00:00Z" };
      s.completeOnboarding("hsk", 40, true, 1);
      const current = snapshot(useProgress.getState());
      const restored = parseBackup(compactStateForCloud(current))!;
      for (const result of [mergeProgress(stale, restored), mergeProgress(restored, stale)]) {
        expect(result.placement).toEqual(current.placement);
        expect(result.lastLesson).toEqual({ level: 1, lesson: 1 });
        expect(result.skipped[3]).toBe(true);
        expect(result.lessons["h2-l001"].passed).toBe(true);
        expect(result.cards["w:h2-0001"]).toBeDefined();
        expect(result.settings.beginnerMode).toBe(true);
      }
      expect(resolveNextHskTarget({}, { level: 1, lesson: 1 }, { 1: true, 2: true, 3: true, 4: true }, 1).level).toBe(1);
    } finally { useProgress.setState(INITIAL_PROGRESS_DATA); }
  });
});
