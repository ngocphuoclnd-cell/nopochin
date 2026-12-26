import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PLACEMENT_QUESTIONS, computePlacementLevel } from "@/lib/placement";
import { computeTodayPlan, resolveLearningStage } from "@/lib/todayPlan";
import { dialoguesForLevel } from "@/lib/crossLinks";
import { buildDeckExport, parseCustomDeckImport, pickCramCards } from "@/lib/deckShare";
import { newCard, State } from "@/lib/srs";

describe("NopoChin v4.5 (v10-max-ping) — Tối ưu Bundle, Chẩn đoán 60s, TodayPlan 4 Chặng, Cram FSRS & Deck Share", () => {
  it("grammar-index.json nhẹ (< 70 KB) đủ 110 điểm ngữ pháp và dialoguesForLevel mở trần lên HSK 6–9", () => {
    const raw = fs.readFileSync(path.resolve("src/data/grammar-index.json"), "utf8");
    expect(Buffer.byteLength(raw, "utf8")).toBeLessThan(70_000);
    const arr = JSON.parse(raw) as { slug: string; level: number }[];
    expect(arr).toHaveLength(110);
    expect(arr.filter((g) => g.level === 7)).toHaveLength(15);

    const c1Dialogues = dialoguesForLevel(7, 0, 2);
    expect(c1Dialogues.some((d) => d.level === 6)).toBe(true);
  });

  it("Chẩn đoán Định vị 60 giây (placement.ts) định vị chuẩn xác từ HSK 1 đến HSK 6–9 và tính đúng skipLevels", () => {
    expect(PLACEMENT_QUESTIONS).toHaveLength(6);

    const zero = computePlacementLevel([1, 1, 1, 1, 1, 1]);
    expect(zero.level).toBe(1);
    expect(zero.skipLevels).toEqual([]);

    const mid = computePlacementLevel([0, 0, 0, 0, 1, 1]);
    expect(mid.level).toBe(4);
    expect(mid.skipLevels).toEqual([1, 2, 3]);

    const max = computePlacementLevel([0, 0, 0, 0, 0, 0]);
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

  it("PWA Service Worker nâng lên nopochin-v11 và giữ bền vững kho âm thanh nopochin-audio-v1", () => {
    const sw = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
    expect(sw).toContain('CACHE = "nopochin-v11"');
    expect(sw).toContain('AUDIO_CACHE = "nopochin-audio-v1"');
  });
});
