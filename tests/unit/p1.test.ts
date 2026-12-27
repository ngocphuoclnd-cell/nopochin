import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getMockHistory } from "@/lib/assessment";
import { computePlacementLevel, createPlacement } from "@/lib/placement";
import { buildMockTest, MOCK_CONFIG, rng, type MockSource } from "@/lib/mockTest";
import { buildQuestion } from "@/lib/quiz";
import { clozeText } from "@/lib/cloze";
import { checkSentenceOffline, gradeTranslationOffline } from "@/lib/aiTutor";
import { compactStateForCloud, mergeProgress } from "@/lib/syncMerge";
import { parseBackup, snapshot, useProgress } from "@/store/progress";
import type { LevelData } from "@/lib/types";

const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8"));
const words = Array.from({ length: 7 }, (_, i) =>
  read<LevelData>(`public/data/hsk/${i + 1}.json`).lessons.flatMap((l) => l.words)).flat();
const source = read<MockSource>("public/data/mock-src.json");

describe("P1 · định vị và chấm điểm", () => {
  it("không thể vượt cấp bằng một vị trí cố định, giữ khóa khi trộn và không bỏ qua lỗ hổng nền tảng", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 100; seed++) {
      const questions = createPlacement(rng(seed));
      const key = questions.map((q) => q.answer);
      for (const q of questions) {
        seen.add(q.id);
        expect(new Set(q.options).size).toBe(4);
      }
      for (let pos = 0; pos < 4; pos++) {
        const result = computePlacementLevel(Array(6).fill(pos), questions);
        expect(result.correctCount).toBeLessThanOrEqual(2);
        expect(result.skipLevels).toEqual([]);
      }
      expect(computePlacementLevel(key, questions).level).toBe(6);
      expect(computePlacementLevel([null, ...key.slice(1)], questions).level).toBe(1);
    }
    expect(seen.size).toBe(12);
  });

  it.each([0, 179, 180, 190, 200, 210, 220, 239, 240, 300])("điểm %i/300 giữ nguyên qua lịch sử, sao lưu và đồng bộ", (points) => {
    const store = useProgress.getState();
    const id = `m:hsk4:${points}`;
    const score = points / 300;
    expect(store.recordQuiz(id, score).passed).toBe(points >= 180);
    expect(store.recordQuiz(`lesson-${points}`, score).passed).toBe(points >= 240);
    const old = { lessons: { [id]: { best: score, passed: points >= 240 } }, xp: 0, cards: {} };
    const parsed = parseBackup(old)!;
    const merged = mergeProgress(old, parsed);
    for (const state of [parsed, merged, compactStateForCloud(merged)]) {
      expect(getMockHistory(state.lessons!)[0].passed).toBe(points >= 180);
      expect(state.lessons![id].mockRule).toBe(1);
    }
    expect(parsed.lessons![id].best).toBe(score);
  });
});

describe("P1 · ranh giới từ", () => {
  const reviewed = read<Record<string, [string, string, string[]?]>>("content/reviewed-examples.json");
  const intermediate = read<[string, string, string][]>("content/intermediate-examples.json");
  const advanced = read<[string, string, string][]>("content/advanced-examples.json");
  const targets = new Map<string, string>();
  for (const [marked, vi, py] of [...intermediate, ...advanced]) {
    const zh = marked.replace(/[\[\]]/g, "");
    for (const [, hz] of marked.matchAll(/\[([^\]]+)\]/g)) {
      if (reviewed[hz]) throw new Error(`Trùng từ đích ${hz}`);
      reviewed[hz] = [zh.replace(hz, `[${hz}]`), vi];
      targets.set(hz, py);
    }
  }

  it("HSK 5–9 có đủ ví dụ, dịch, phiên âm và chỉ che từ đích của từng thẻ mới", () => {
    const levels = [5, 6, 7].map(lv => read<LevelData>(`public/data/hsk/${lv}.json`));
    const checked = new Set<string>();
    expect(levels.map(level => level.lessons.flatMap(l => l.words).length)).toEqual([1547, 1684, 4876]);
    for (const lesson of levels.flatMap(level => level.lessons)) {
      const sentences = new Set<string>();
      for (const word of lesson.words) {
        const ex = word.ex?.[0];
        expect(ex?.zh && ex.py && ex.vi).toBeTruthy();
        if (!targets.has(word.hz) || !ex) continue;
        expect(sentences.has(ex.zh)).toBe(false);
        sentences.add(ex.zh);
        checked.add(word.hz);
        expect([clozeText(ex, word.hz, `[${word.hz}]`), ex.vi]).toEqual(reviewed[word.hz]);
        expect(ex.py).toBe(targets.get(word.hz));
        // A rhotic suffix shares the preceding syllable, unlike ér in 女儿.
        const syllables = ex.py.split(" ");
        const rhotic = syllables.filter((s) => s.endsWith("r") && !/^[eēéěè]r$/.test(s));
        expect(syllables.length + rhotic.length).toBe([...ex.zh].length);
      }
    }
    expect(checked.size).toBe(2628 + 688);
    expect(checked.size).toBe(targets.size);
    expect(reviewed["升温"][0]).toContain("开始[升温]");
    expect(reviewed["日前"][0]).toContain("于[日前]");
    expect(reviewed["动力"][0]).toContain("提供[动力]");
  });

  it("giữ ví dụ mới ở các mục đã phát hiện lỗi và chỉ che đúng một vị trí đã duyệt", () => {
    for (const hz of "要点 国歌 常温 机关 理会 开办 动感 亲身 用意 心得 学说 友人 落成 上火 出任 须知 国学 列 有机 人手 人间".split(" ")) {
      const word = words.find((word) => word.hz === hz)!;
      expect(word.ex?.map((e) => clozeText(e, hz, `[${hz}]`))).toEqual([reviewed[hz][0]]);
      expect(buildQuestion(word, "cloze", words.slice(0, 12), 1).type).toBe("cloze");
    }
    expect(clozeText({ zh: "请把电视机关掉。", py: "" }, "机关", "_")).toBeUndefined();
    expect(clozeText({ zh: "法国歌手", py: "", at: 0 }, "国歌", "_")).toBeUndefined();
    expect(clozeText({ zh: "我和我", py: "", at: 2 }, "我", "_")).toBe("我和_");
  });

  it("đủ số câu, mọi chỗ trống của cả 7 cấp đều có nguồn biên tập", () => {
    for (let level = 1; level <= 7; level++) {
      for (const seed of [1, 2, 3, 7, 42, 100, 2026, 98765]) {
        const qs = buildMockTest(level, words, source, seed);
        const cfg = MOCK_CONFIG[level];
        for (const part of ["nghe", "doc", "viet"] as const) {
          expect(qs.filter((q) => q.section === part)).toHaveLength(cfg[part]);
        }
        const fills = qs.filter((q) => q.kind === "read-fill");
        expect(fills.length).toBeGreaterThanOrEqual(Math.floor(cfg.doc / 2));
        for (const q of fills) {
          expect(q.text!.replace("（　）", `[${q.answer}]`)).toBe(reviewed[q.answer][0]);
          expect(q.options).toContain(q.answer);
        }
      }
    }
  }, 30000);
});

describe("P1 · phản hồi ngoại tuyến và phiên học", () => {
  it("không suy ra điểm hay độ tự nhiên từ độ dài, từ khóa và câu mẫu", () => {
    for (const referenceTarget of [undefined, "我是学生。"]) {
      const result = gradeTranslationOffline({ direction: "vi2zh", sourceText: "Tôi là học sinh.",
        userTranslation: "我不是学生。", referenceTarget, keywords: ["学生"] });
      expect(result.notesVi.join(" ")).toContain("phủ định");
      expect(result.score).toBeNull();
      expect(result.accuracy).toBeNull();
    }
    const reverse = gradeTranslationOffline({ direction: "zh2vi", sourceText: "我有3本书。", userTranslation: "Bạn có 2 cuốn sách." });
    expect(reverse.notesVi.join(" ")).toMatch(/chủ ngữ/);
    expect(reverse.notesVi.join(" ")).toMatch(/số lượng/);
    expect(checkSentenceOffline({ sentence: "我是去学校昨天学生。" })).toMatchObject({ score: null, isNatural: false });
  });

  it("giữ bản nháp cục bộ khi đồng bộ, xóa khi đăng xuất và đặt lại", () => {
    const draft = { words: ["1", "2"], remaining: ["2"], again: { "2": 1 } };
    const state = useProgress.getState;
    state().saveStudyDraft("l1", draft);
    expect(snapshot(state())).not.toHaveProperty("studyDrafts");
    state().applyMergedState(mergeProgress({}, {}));
    expect(state().studyDrafts?.l1).toEqual(draft);
    state().wipeForSignOut();
    expect(state().studyDrafts).toBeUndefined();
    state().saveStudyDraft("l1", draft);
    state().resetAll();
    expect(state().studyDrafts).toBeUndefined();
  });
});
