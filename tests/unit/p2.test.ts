import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { INITIAL_PROGRESS_DATA, EMPTY_DAY, parseBackup, snapshot, useProgress } from "@/store/progress";
import { mergeProgress, compactStateForCloud } from "@/lib/syncMerge";
import { computeTodayPlan } from "@/lib/todayPlan";
import { resolveNextHskTarget } from "@/lib/nextLesson";
import { wordsInLesson } from "@/lib/levels";
import { buildMockTest, type MockSource } from "@/lib/mockTest";
import { mockOutcome } from "@/lib/assessment";
import { todayKey } from "@/lib/date";
import type { LevelData } from "@/lib/types";

const date = "2026-12-18";
const data = (level: number): LevelData => JSON.parse(readFileSync("public/data/hsk/" + level + ".json", "utf8"));
function session(id: string, correct: number, reviews: number, base = 0) {
  const delta = { correct, answered: 10, review: reviews, reviews, xp: reviews * 2 };
  return {
    ...INITIAL_PROGRESS_DATA,
    xp: base + delta.xp, xpByDay: { [date]: base + delta.xp },
    activity: { [date]: { ...EMPTY_DAY, correct: base + correct, answered: base + 10, review: base + reviews } },
    reviewsByDay: { [date]: base + reviews },
    contributions: { [date]: { [id.repeat(32)]: delta } },
  };
}

describe("P2 · tiến độ và đồng bộ", () => {
  it("gộp hai phiên độc lập, gửi lại, đảo thứ tự và khôi phục", () => {
    const a = session("a", 9, 5), b = session("b", 2, 6);
    const ab = mergeProgress(a, b);
    expect(ab.activity[date]).toMatchObject({ correct: 11, answered: 20, review: 11 });
    expect(ab.reviewsByDay[date]).toBe(11);
    expect(ab.xp).toBe(22);
    const restored = parseBackup(JSON.parse(JSON.stringify(compactStateForCloud(ab))))!;
    expect(restored.contributions).toEqual(ab.contributions);
    for (const next of [mergeProgress(b, a), mergeProgress(restored, b), mergeProgress(ab, restored)]) {
      expect(next.activity).toEqual(ab.activity);
      expect(next.reviewsByDay).toEqual(ab.reviewsByDay);
      expect(next.xp).toBe(22);
    }
  });
  it("chỉ tính một lần phần lịch sử cũ và phần chung sau đồng bộ ba máy", () => {
    const a = session("a", 9, 5, 30), b = session("b", 2, 6, 30), c = session("c", 1, 2, 30);
    const left = mergeProgress(mergeProgress(a, b), mergeProgress(b, c));
    const right = mergeProgress(a, mergeProgress(c, b));
    expect(left.activity[date]).toMatchObject({ correct: 42, answered: 60, review: 43 });
    expect(left.activity).toEqual(right.activity);
    expect(left.xp).toBe(56);
    expect(mergeProgress(left, session("a", 9, 8, 30)).reviewsByDay[date]).toBe(46);
    expect(parseBackup({ ...left, contributions: { [date]: { ["a".repeat(32)]: { xp: -1 } } } })).toBeNull();
  });
  it("ghi đúng phiên từ các thao tác học, không thêm điểm vượt cấp", () => {
    useProgress.setState(INITIAL_PROGRESS_DATA);
    const store = useProgress.getState();
    store.skipLevel(1);
    expect(useProgress.getState().lessons).toEqual({});
    store.recordQuiz("h1-l002", 0.4);
    expect(useProgress.getState().lessons["h1-l002"].learned).toBe(false);
    store.markLearned("h1-l001", ["h1-0001"]);
    store.logAnswer(true);
    store.logActivity("essay");
    store.addXp(5);
    store.reviewCard("w:h1-0001", 3);
    const s = snapshot(useProgress.getState());
    expect(Object.values(s.contributions![todayKey()])).toEqual([{ learn: 1, answered: 1, correct: 1, essay: 1, xp: 5, reviews: 1, review: 1 }]);
    expect(mergeProgress(s, s).xp).toBe(5);
    useProgress.setState(INITIAL_PROGRESS_DATA);
  });
  it("bỏ sao ảo khỏi bản cũ, giữ kết quả thật và đề xuất đúng cấp", () => {
    const old = { ...INITIAL_PROGRESS_DATA, skipped: { 1: true }, lessons: {
      "h1-l001": { passed: true, stars: 1 },
      "h1-l002": { passed: true, stars: 1, learned: true, best: 0.6 },
      "h1-l003": { passed: true, stars: 2, learned: true, best: 0.9 },
    } };
    const s = parseBackup(old)!;
    expect(s.lessons!["h1-l001"]).toBeUndefined();
    expect(s.lessons!["h1-l002"]).toMatchObject({ learned: true, passed: false, stars: 0 });
    expect(s.lessons!["h1-l003"]).toEqual(old.lessons["h1-l003"]);
    expect(mergeProgress(old, s).lessons).toEqual(s.lessons);
    expect(resolveNextHskTarget(s.lessons!, undefined, s.skipped).level).toBe(2);
  });
  it("đúng số từ cho mọi bài và tách riêng mục tiêu đầu ra", () => {
    for (let level = 1; level <= 7; level++) {
      for (const lesson of data(level).lessons) expect(wordsInLesson(level, lesson.index)).toBe(lesson.words.length);
    }
    const plan = (today: Partial<typeof EMPTY_DAY>) => computeTodayPlan({ dueNow: 0, totalCards: 1, nextLesson: { level: 6, lesson: 1 }, today });
    expect(plan({ learn: 2 })[3].done).toBe(false);
    expect(plan({ translation: 2 })[1].done).toBe(false);
    expect(plan({ translation: 1 })[3]).toMatchObject({ done: false, progress: [1, 2] });
    expect(plan({ essay: 1 })[3]).toMatchObject({ done: true, progress: [1, 1] });
    expect(plan({ speak: 10 })[3]).toMatchObject({ done: true, progress: [10, 10] });
  });
});

it("P2 · 30 đề cao cấp đầy đủ, không dùng hội thoại, từ và đoạn văn cấp thấp", () => {
  const src: MockSource = JSON.parse(readFileSync("public/data/mock-src.json", "utf8"));
  const words = [1, 7].flatMap(l => data(l).lessons.flatMap(lesson => lesson.words));
  const high = new Set(words.filter(w => w.lv === 7).map(w => w.hz));
  const lines = new Set(src.dialogues.filter(d => d.level === 7).flatMap(d => d.lines.map(l => l.zh)));
  const passages = new Set(src.passages.filter(p => p.level === 7).map(p => p.zh));
  expect(mockOutcome(7, true)).toBe("Đạt mục tiêu luyện tập");
  for (let seed = 1; seed <= 30; seed++) {
    const exam = buildMockTest(7, words, src, seed);
    expect(exam).toHaveLength(65);
    expect(exam.filter(q => q.kind.endsWith("reply"))).toHaveLength(14);
    for (const q of exam) {
      if (q.kind.endsWith("reply")) expect(lines.has((q.audio ?? q.text)!)).toBe(true);
      if (q.kind === "read-passage") expect(passages.has(q.text!)).toBe(true);
      if (q.kind === "read-fill" || q.kind === "write-hanzi") expect(high.has(q.answer)).toBe(true);
      if (q.options) expect(q.options).toContain(q.answer);
    }
  }
}, 20000);
