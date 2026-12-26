import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import { SYNONYM_GROUPS, WRITTEN_UPGRADES, synonymsForWord } from "@/lib/synonyms";
import { grammarForWord } from "@/lib/crossLinks";
import { MOCK_CONFIG, buildMockTest, type MockSource } from "@/lib/mockTest";
import { IMMERSION_SAMPLES, analyzeTextProfile, segmentCustomText } from "@/lib/customReader";
import { buildDictIndex } from "@/lib/dictSearchCore";
import {
  ESSAY_PROMPTS,
  ROLEPLAY_SCENARIOS,
  TRANSLATION_PROMPTS,
  computeVerbatimOverlapPct,
  gradeEssayOffline,
  gradeTranslationOffline,
} from "@/lib/aiTutor";
import { SANDHI_PHRASES, buildPhraseReferencePath, evaluatePhraseContour } from "@/lib/pitch";
import { splitSentencesForTts } from "@/lib/tts";
import type { DictEntry, LevelData } from "@/lib/types";

interface GrammarRow {
  slug: string;
  level: number;
  mistakes: unknown[];
  examples: unknown[];
  quiz: unknown[];
}

const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.resolve(rel), "utf8")) as T;

describe("NopoChin v4.0 (v9-max-level) — Lộ trình Từ Số 0 → Max Level HSK 9 (C1–C2)", () => {
  it("Trụ cột 1: Đủ 110 chuyên đề ngữ pháp (15 HSK 7–9), 26 bài đọc, 26 giao tiếp, 420 câu Shadowing & Thi thử HSK 7–9", () => {
    const grammar = readJson<GrammarRow[]>("src/data/grammar.json");
    expect(grammar.length).toBe(110);
    const hsk7Grammar = grammar.filter((g) => g.level === 7);
    expect(hsk7Grammar.length).toBe(15);
    expect(hsk7Grammar.every((g) => g.mistakes.length > 0 && g.examples.length >= 2 && g.quiz.length >= 2)).toBe(true);

    // Liên kết ngược ngữ pháp hoạt động tới HSK 7-9
    expect(grammarForWord("鉴于").some((g) => g.level === 7)).toBe(true);

    const readings = readJson<{ slug: string; level: number }[]>("src/data/reading-index.json");
    expect(readings.length).toBe(26);
    expect(readings.filter((r) => r.level === 7).length).toBeGreaterThanOrEqual(5);

    const dialogues = readJson<{ slug: string; level: number }[]>("src/data/dialogues-index.json");
    expect(dialogues.length).toBe(29);
    expect(dialogues.filter(d => d.level === 7)).toHaveLength(3);
    expect(dialogues.filter((d) => d.level >= 6).length).toBeGreaterThanOrEqual(2);

    const sentences = readJson<Record<string, { zh: string; vi: string }[]>>("public/data/sentences.json");
    const totalShadow = Object.values(sentences).reduce((a, arr) => a + arr.length, 0);
    expect(totalShadow).toBe(420);
    expect(sentences["7"]?.length).toBe(60);
    expect(sentences["7"]?.every((s) => s.vi.trim().length > 0)).toBe(true);

    // Thi thử HSK 7-9 (90 phút, 65 câu)
    expect(MOCK_CONFIG[7]).toEqual({ nghe: 25, doc: 25, viet: 15, minutes: 90 });
    const hsk7Data = readJson<LevelData>("public/data/hsk/7.json");
    const mockSrc = readJson<MockSource>("public/data/mock-src.json");
    const exam = buildMockTest(7, hsk7Data.lessons.flatMap((l) => l.words), mockSrc, 2026);
    expect(exam.filter((q) => q.section === "nghe").length).toBe(25);
    expect(exam.filter((q) => q.section === "doc").length).toBe(25);
    expect(exam.filter((q) => q.section === "viet").length).toBe(15);
  });

  it("Trụ cột 2: Kho Từ đồng nghĩa (近义词) & Văn viết (书面语) đầy đủ và tra cứu ngược hoạt động chính xác", () => {
    expect(SYNONYM_GROUPS.length).toBeGreaterThanOrEqual(24);
    expect(WRITTEN_UPGRADES.length).toBeGreaterThanOrEqual(18);
    expect(SYNONYM_GROUPS.every((g) => g.words.length >= 2 && g.quiz.options.length >= 2)).toBe(true);

    const hits = synonymsForWord("适合");
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0].words.some((w) => w.hz === "合适")).toBe(true);
  });

  it("Trụ cột 3: Phòng Đọc Mở (Immersion Reader) tách từ Maximum Forward Matching & tính hồ sơ độ khó HSK chuẩn xác", () => {
    const dictCore = readJson<DictEntry[]>("public/data/dict-core.json");
    const idx = buildDictIndex(dictCore);
    const sample = IMMERSION_SAMPLES[0];
    const paragraphs = segmentCustomText(sample.text, idx);
    expect(paragraphs.length).toBeGreaterThanOrEqual(1);
    const allTokens = paragraphs.flatMap((p) => p.tokens);
    const hanTokens = allTokens.filter((t) => /[\u4e00-\u9fff]/.test(t.t));
    expect(hanTokens.length).toBeGreaterThan(20);
    expect(hanTokens.some((t) => t.t.length >= 2)).toBe(true);

    const knownSample = new Set(hanTokens.slice(0, 5).map((t) => t.t));
    const profile = analyzeTextProfile(paragraphs, knownSample);
    expect(profile.charCount).toBeGreaterThan(40);
    expect(profile.uniqueWords).toBeGreaterThan(10);
    expect(profile.knownPct).toBeGreaterThan(0);
    expect(profile.estimatedLevel).toBeGreaterThanOrEqual(1);
    expect(profile.estimatedLevel).toBeLessThanOrEqual(7);
  });

  it("Trụ cột 4: Xưởng Biên dịch Việt↔Trung & Viết luận HSK 4–9 / HSK 6 缩写 (cảnh báo chép nguyên văn >35%)", () => {
    expect(TRANSLATION_PROMPTS.length).toBeGreaterThanOrEqual(15);
    expect(ESSAY_PROMPTS.length).toBeGreaterThanOrEqual(8);
    expect(ROLEPLAY_SCENARIOS.length).toBeGreaterThanOrEqual(9);
    expect(ROLEPLAY_SCENARIOS.some((s) => s.level === 7)).toBe(true);

    const trGood = gradeTranslationOffline({
      direction: "vi2zh",
      sourceText: "Tối qua tôi đã đặt quyển sách đó lên bàn.",
      userTranslation: "昨晚我把那本书放在客厅的桌子上了。",
      referenceTarget: "昨晚我把那本书放在客厅的桌子上了。",
      keywords: ["把", "放", "桌子"],
      level: 3,
    });
    expect(trGood.feedbackVi).toContain("trùng khớp");
    expect(trGood.score).toBeNull();

    const hsk6Prompt = ESSAY_PROMPTS.find((p) => p.taskType === "hsk6_summary")!;
    expect(hsk6Prompt.sourcePassage).toBeTruthy();

    // Chép gần nguyên văn đề gốc -> overlap > 35% và sinh cảnh báo
    const copied = hsk6Prompt.sourcePassage!.slice(0, 220);
    const overlap = computeVerbatimOverlapPct(copied, hsk6Prompt.sourcePassage!);
    expect(overlap).toBeGreaterThan(80);
    const copiedGrade = gradeEssayOffline({
      taskType: "hsk6_summary",
      title: hsk6Prompt.title,
      promptVi: hsk6Prompt.promptVi,
      essay: copied,
      sourcePassage: hsk6Prompt.sourcePassage,
      keywords: hsk6Prompt.keywords,
      minChars: hsk6Prompt.minChars,
      maxChars: hsk6Prompt.maxChars,
      level: 6,
    });
    expect(copiedGrade.verbatimOverlapPct).toBeGreaterThan(35);
    expect(copiedGrade.issuesVi.some((i) => i.includes("35%"))).toBe(true);

    // Bài nghị luận HSK 7-9 dùng liên từ văn viết & chia đoạn rõ ràng
    const goodEssay = [
      "随着生成式人工智能的迅速普及，高校学生的学习方式正在发生深刻变革。不可否认，人工智能显著提高了资料检索和信息整理的效率。",
      "然而，过度依赖算法答案也可能削弱学生的独立思考与批判性思维能力。此外，若缺乏明确的使用规范，学术诚信同样面临严峻挑战。",
      "综上所述，我们应当将人工智能视为辅助工具，一方面善用其技术优势，另一方面坚持独立分析与验证，从而实现效率与思维深度的平衡。",
    ].join("\n");
    const essayGrade = gradeEssayOffline({
      taskType: "hsk79_essay",
      title: "AI & tư duy độc lập",
      promptVi: "Phân tích hai mặt của AI",
      essay: goodEssay,
      keywords: ["人工智能", "独立思考", "效率", "批判性", "规范"],
      minChars: 150,
      maxChars: 700,
      level: 7,
    });
    expect(essayGrade.score).toBeGreaterThanOrEqual(80);
    expect(essayGrade.connectorsUsed.length).toBeGreaterThanOrEqual(3);
  });

  it("Trụ cột 5: Biến điệu cụm 2–3 âm tiết (Sandhi), TTS chia đoạn văn bản dài & Sitemap + PWA v10", () => {
    expect(SANDHI_PHRASES.length).toBeGreaterThanOrEqual(6);
    const refPath = buildPhraseReferencePath([2, 3]);
    expect(refPath.length).toBeGreaterThanOrEqual(10);

    // Tạo đường tần số giả lập cụm 2 âm tiết (Thanh 2 tăng lên + Thanh 3 hạ sâu rồi nhích lên)
    const frames: number[] = [];
    for (let i = 0; i < 16; i++) frames.push(145 + i * 5);
    for (let i = 0; i < 8; i++) frames.push(155 - i * 8);
    for (let i = 0; i < 8; i++) frames.push(100 + i * 6);
    const phraseRes = evaluatePhraseContour([2, 3], frames);
    expect(phraseRes.segments.length).toBe(2);
    expect(phraseRes.score).toBeGreaterThanOrEqual(65);

    // TTS chia câu cho văn bản dài > 110 ký tự không vượt quá ngưỡng mỗi đoạn
    const longText = "第一句话介绍背景，说明数字经济的发展速度非常快。第二句话分析挑战，指出传统行业必须加快转型步伐，才能适应新的竞争环境。第三句话总结全文，强调技术与人才协同的重要性。";
    const chunks = splitSentencesForTts(longText, 70);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.every((c) => c.length <= 70)).toBe(true);
    expect(chunks.join("")).toBe(longText);

    // Sitemap & PWA v10
    const urls = sitemap().map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/doc/tu-nhap/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/cong-cu/tu-dong-nghia/"))).toBe(true);
    expect(urls.every((u) => u.endsWith("/"))).toBe(true);

    const sw = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
    expect(sw).toMatch(/CACHE = "nopochin-v1\d+"/);
    expect(sw).toContain('"/doc/tu-nhap/"');
    expect(sw).toContain('"/cong-cu/tu-dong-nghia/"');
  });
});
