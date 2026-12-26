import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PLACEMENT_QUESTIONS, computePlacementLevel } from "@/lib/placement";
import { computeTodayPlan, resolveLearningStage } from "@/lib/todayPlan";
import { dialoguesForLevel, keywordsForGrammar } from "@/lib/crossLinks";
import { buildDeckExport, parseCustomDeckImport, pickCramCards } from "@/lib/deckShare";
import { gradeTranslationOffline } from "@/lib/aiTutor";
import { toTraditional } from "@/lib/trad";
import { buildRadicalQuestion, RADICALS } from "@/lib/radicals";
import { buildMockTest, type MockSource } from "@/lib/mockTest";
import type { LevelData } from "@/lib/types";
import { newCard, State } from "@/lib/srs";

describe("NopoChin v4.5 (v10-max-ping) — Tối ưu Bundle, Chẩn đoán 60s, TodayPlan 4 Chặng, Cram FSRS & Deck Share", () => {
  it("grammar-index.json nhẹ (< 70 KB) đủ 110 điểm ngữ pháp và dialoguesForLevel mở trần lên HSK 6–9", () => {
    const raw = fs.readFileSync(path.resolve("src/data/grammar-index.json"), "utf8");
    expect(Buffer.byteLength(raw, "utf8")).toBeLessThan(70_000);
    const arr = JSON.parse(raw) as { slug: string; level: number }[];
    expect(arr).toHaveLength(110);
    expect(arr.filter((g) => g.level === 7)).toHaveLength(15);

    const c1Dialogues = dialoguesForLevel(7, 0, 2);
    expect(c1Dialogues.map(d => d.level)).toEqual([7, 7]);
    expect(dialoguesForLevel(6).every(d => d.level === 6)).toBe(true);
  });

  it("Chẩn đoán Định vị 60 giây (placement.ts) định vị chuẩn xác từ HSK 1 đến HSK 6–9 và phân bổ đều đáp án A–D", () => {
    expect(PLACEMENT_QUESTIONS).toHaveLength(6);
    const correctAnswers = PLACEMENT_QUESTIONS.map((q) => q.answer);
    expect(new Set(correctAnswers).size).toBe(4); // đủ cả 4 vị trí A/B/C/D, không dồn toàn bộ vào A

    const blindA = computePlacementLevel([0, 0, 0, 0, 0, 0]);
    expect(blindA.level).toBe(1);
    expect(blindA.skipLevels).toEqual([]);

    const wrongAll = PLACEMENT_QUESTIONS.map((q) => (q.answer + 1) % q.options.length);
    const zero = computePlacementLevel(wrongAll);
    expect(zero.level).toBe(1);
    expect(zero.skipLevels).toEqual([]);

    const mid = computePlacementLevel([...correctAnswers.slice(0, 4), wrongAll[4], wrongAll[5]]);
    expect(mid.level).toBe(4);
    expect(mid.skipLevels).toEqual([1, 2, 3]);

    const max = computePlacementLevel(correctAnswers);
    expect(max.level).toBe(6);
    expect(max.skipLevels).toEqual([1, 2, 3, 4, 5]);
  });

  it("computeTodayPlan tự tiến hóa mượt theo 4 chặng sư phạm từ Chặng 0 đến HSK 6–9", () => {
    expect(resolveLearningStage(1, true).stage).toBe(0);
    expect(resolveLearningStage(2, false).stage).toBe(1);
    expect(resolveLearningStage(4, false).stage).toBe(2);
    expect(resolveLearningStage(7, false).stage).toBe(3);

    const midPlan = computeTodayPlan({ dueNow: 0, totalCards: 100, nextLesson: { level: 4, lesson: 2 }, goal: "hsk" });
    expect(midPlan.find((t) => t.id === "talk")?.href).toBe("/cong-cu/tu-dong-nghia/");
    expect(midPlan.find((t) => t.id === "pron")?.href).toBe("/cong-cu/tro-ly-ai/?tab=translate");

    const maxPlan = computeTodayPlan({ dueNow: 0, totalCards: 500, nextLesson: { level: 7, lesson: 1 }, goal: "hsk" });
    expect(maxPlan.find((t) => t.id === "talk")?.href).toBe("/doc/tu-nhap/");
    expect(maxPlan.find((t) => t.id === "pron")?.href).toBe("/cong-cu/tro-ly-ai/?tab=essay");
  });

  it("pickCramCards ưu tiên đúng thẻ đang học / hay quên và parseCustomDeckImport chặn 100% file hỏng", () => {
    const cards = {
      "w:easy": { ...newCard(new Date("2027-05-01T00:00:00Z")), state: State.Review, lapses: 0 },
      "w:hard": { ...newCard(new Date("2027-04-01T00:00:00Z")), state: State.Review, lapses: 5 },
      "w:learning": { ...newCard(new Date("2027-06-01T00:00:00Z")), state: State.Learning, lapses: 1 },
    };
    expect(pickCramCards(cards, 2)).toEqual(["w:learning", "w:hard"]);

    expect(parseCustomDeckImport(null)).toBeNull();
    expect(parseCustomDeckImport({ app: "other", name: "x", cards: [] })).toBeNull();
    expect(parseCustomDeckImport({ app: "nopochin-deck", name: "Empty", cards: [] })).toBeNull();

    const exported = buildDeckExport({
      id: "dk1",
      name: "Chuyên ngành AI",
      createdAt: "2026-12-26T00:00:00Z",
      cards: [{ id: "1", front: "人工智能", back: "trí tuệ nhân tạo", pinyin: "rén gōng zhì néng" }],
    });
    const reimported = parseCustomDeckImport(exported);
    expect(reimported?.name).toBe("Chuyên ngành AI");
    expect(reimported?.cards).toHaveLength(1);
    expect(reimported?.cards[0].front).toBe("人工智能");
  });

  it("PWA Service Worker nâng lên nopochin-v12 và giữ bền vững kho âm thanh nopochin-audio-v1", () => {
    const sw = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
    expect(sw).toContain('CACHE = "nopochin-v12"');
    expect(sw).toContain('AUDIO_CACHE = "nopochin-audio-v1"');
  });

  it("Khắc phục hồi quy từ trải nghiệm thực tế Vòng 1 & 2: keywordsForGrammar, Phồn thể ngữ cảnh & Dịch tự nhập Offline", () => {
    const kws = keywordsForGrammar({
      title: "Xét thấy… / Do đó: 鉴于 / 有鉴于此",
      titleZh: "“鉴于”与“有鉴于此”",
      structures: ["鉴于 + thực tế，…", "…，有鉴于此，…"],
    });
    expect(kws).toContain("鉴于");
    expect(kws).toContain("有鉴于此");
    expect(kws).not.toContain("与");

    expect(toTraditional("表面")).toBe("表面");
    expect(toTraditional("表示")).toBe("表示");
    expect(toTraditional("复合型")).toBe("複合型");

    const customWrong = gradeTranslationOffline({
      direction: "zh2vi",
      sourceText: "去年大学毕业后，我进入了一家中国跨国公司工作。",
      userTranslation: "Câu dịch hoàn toàn sai không liên quan.",
      referenceTarget: "Năm ngoái sau khi tốt nghiệp đại học, tôi vào làm tại một công ty đa quốc gia Trung Quốc.",
      level: 4,
    });
    expect(customWrong.score).toBeNull();
    expect(customWrong.feedbackVi).toContain("Chưa chấm nghĩa");
    expect(customWrong.referenceTarget).toContain("Năm ngoái");

    const noRef = gradeTranslationOffline({
      direction: "zh2vi",
      sourceText: "人工智能正在改变世界。",
      userTranslation: "Trí tuệ nhân tạo đang thay đổi thế giới.",
      level: 5,
    });
    expect(noRef.referenceTarget).toBe("");
  });

  it("Khắc phục hồi quy từ trải nghiệm thực tế Vòng 3: Trắc nghiệm bộ thủ không lộ đáp án, lọc số nét & Shadowing HSK 7–9 học thuật", () => {
    expect(RADICALS.every((r) => r.strokes >= 2 && r.strokes <= 12)).toBe(true);
    let seed = 42;
    const nextRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    let meaningCount = 0;
    for (let k = 0; k < 40; k++) {
      const q = buildRadicalQuestion(nextRng);
      if (q.mode === "meaning") {
        meaningCount++;
        expect(q.subPrompt).not.toBe(q.radical.viName);
        expect(q.subPrompt?.toLowerCase()).not.toContain(q.radical.meaning.split(",")[0].trim().toLowerCase());
      }
    }
    expect(meaningCount).toBeGreaterThan(5);

    const sents = JSON.parse(fs.readFileSync(path.resolve("public/data/sentences.json"), "utf8")) as Record<
      string,
      { zh: string; py: string; vi: string }[]
    >;
    expect(sents["7"]).toHaveLength(60);
    expect(sents["7"].slice(0, 15).every((s) => s.zh.length >= 15 && s.vi.trim().length > 10)).toBe(true);
  });

  it("Khắc phục hồi quy Vòng 4: câu xếp từ thi thử HSK 1 loại bỏ trích dẫn hội thoại & chars.json sửa đúng nghĩa 复/表", () => {
    const hsk1 = JSON.parse(fs.readFileSync(path.resolve("public/data/hsk/1.json"), "utf8")) as LevelData;
    const mockSrc = JSON.parse(fs.readFileSync(path.resolve("public/data/mock-src.json"), "utf8")) as MockSource;
    const words = hsk1.lessons.flatMap((l) => l.words);
    for (const seed of [1, 7, 42, 2026]) {
      const qs = buildMockTest(1, words, mockSrc, seed).filter((q) => q.kind === "write-order");
      expect(qs.length).toBeGreaterThanOrEqual(2);
      for (const q of qs) {
        expect(q.explain ?? "").not.toMatch(/[“”"「」]/);
        expect(q.explain ?? "").not.toMatch(/[？！?!].+[\u4e00-\u9fff]/);
      }
    }
    const chars = JSON.parse(fs.readFileSync(path.resolve("public/data/chars.json"), "utf8")) as Record<string, { nv?: string }>;
    expect(chars["复"]?.nv).toContain("phức tạp");
    expect(chars["表"]?.nv).toContain("bề ngoài");
  });
});
