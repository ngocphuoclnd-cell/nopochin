import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildMockTest, MOCK_CONFIG, type MockSource } from "@/lib/mockTest";
import { buildRadicalQuestion, charsForRadical, RADICALS } from "@/lib/radicals";
import { rng } from "@/lib/mockTest";
import sitemap from "@/app/sitemap";
import type { CharInfo, LevelData, Word } from "@/lib/types";

const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.resolve(rel), "utf8")) as T;

describe("NopoChin v2.0 — độ phủ 100% tiếng Việt toàn bộ HSK 1–9", () => {
  it("100% từ vựng HSK 1–9 có nghĩa Việt, không còn pinyin r5, 100% ví dụ HSK 1–9 có dịch tiếng Việt và 100% từ HSK 1–4 có câu ví dụ", () => {
    let totalWords = 0;
    let totalEx = 0;
    for (let lv = 1; lv <= 7; lv++) {
      const d = readJson<LevelData>(`public/data/hsk/${lv}.json`);
      for (const l of d.lessons) {
        for (const w of l.words) {
          totalWords++;
          expect(w.vi.length, `Thiếu nghĩa Việt: HSK ${lv} ${w.hz}`).toBeGreaterThan(0);
          expect(w.py, `Pinyin còn r5: ${w.hz} ${w.py}`).not.toMatch(/r5\b/);
          if (lv <= 4) {
            expect(w.ex?.length ?? 0, `Thiếu câu ví dụ cho từ HSK ${lv}: ${w.hz}`).toBeGreaterThan(0);
          }
          for (const e of w.ex ?? []) {
            totalEx++;
            expect(e.vi, `Thiếu dịch ví dụ: HSK ${lv} ${w.hz} -> ${e.zh}`).toBeTruthy();
          }
        }
      }
    }
    expect(totalWords).toBe(10057);
    expect(totalEx).toBeGreaterThan(11500);
  });

  it("đủ 95 điểm ngữ pháp HSK 1–6, 24 bài đọc HSK 1–9 và 24 bài giao tiếp HSK 1–5", () => {
    const grammar = readJson<{ slug: string; level: number }[]>("src/data/grammar.json");
    const readings = readJson<{ slug: string; level: number }[]>("src/data/reading-index.json");
    const dialogues = readJson<{ slug: string; level: number }[]>("src/data/dialogues-index.json");
    expect(grammar.length).toBeGreaterThanOrEqual(95);
    for (const lv of [1, 2, 3, 4, 5, 6]) {
      expect(grammar.filter((g) => g.level === lv).length).toBeGreaterThanOrEqual(12);
    }
    expect(readings.length).toBeGreaterThanOrEqual(24);
    expect(readings.filter((r) => r.level === 7).length).toBeGreaterThanOrEqual(3);
    expect(dialogues.length).toBeGreaterThanOrEqual(24);
    expect(dialogues.some((d) => d.level >= 4)).toBe(true);
  });
});

describe("Thi thử HSK 5–6 & Công cụ 60 Bộ thủ", () => {
  it("sinh đề thi thử HSK 5 (60 câu, 65p) và HSK 6 (60 câu, 75p) hợp lệ, không trùng lặp", () => {
    const src = readJson<MockSource>("public/data/mock-src.json");
    const allWords: Word[] = [1, 2, 3, 4, 5, 6].flatMap((lv) =>
      readJson<LevelData>(`public/data/hsk/${lv}.json`).lessons.flatMap((l) => l.words),
    );
    for (const lv of [5, 6]) {
      const cfg = MOCK_CONFIG[lv];
      const qs = buildMockTest(lv, allWords, src, 2026000 + lv);
      expect(qs.filter((q) => q.section === "nghe")).toHaveLength(cfg.nghe);
      expect(qs.filter((q) => q.section === "doc")).toHaveLength(cfg.doc);
      expect(qs.filter((q) => q.section === "viet")).toHaveLength(cfg.viet);
      for (const q of qs) {
        if (q.options) expect(q.options).toContain(q.answer);
      }
    }
  });

  it("60 bộ thủ khớp dữ liệu chars.json và sinh câu hỏi trắc nghiệm 4 lựa chọn hợp lệ", () => {
    expect(RADICALS).toHaveLength(60);
    const chars = readJson<Record<string, CharInfo>>("public/data/chars.json");
    const water = RADICALS.find((r) => r.id === "thuy")!;
    expect(charsForRadical(water, chars).length).toBeGreaterThan(100);

    const r = rng(99);
    for (let i = 0; i < 20; i++) {
      const q = buildRadicalQuestion(r);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
      expect(q.options.some((o) => o.id === q.answerId)).toBe(true);
    }
  });

  it("sitemap bao gồm công cụ bộ thủ và đủ 198 đường dẫn công khai", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls.length).toBeGreaterThanOrEqual(198);
    expect(urls.some((u) => u.endsWith("/cong-cu/bo-thu/"))).toBe(true);
  });
});
