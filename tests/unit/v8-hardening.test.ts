import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sitemap from "@/app/sitemap";
import { PINYIN_AUDIO_CACHE } from "@/lib/pinyinAudio";
import { compactStateForCloud, mergeProgress } from "@/lib/syncMerge";
import { DEFAULT_SETTINGS, INITIAL_PROGRESS_DATA, parseBackup, type DataState } from "@/store/progress";
import { newCard } from "@/lib/srs";
import type { LevelData } from "@/lib/types";

const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.resolve(rel), "utf8")) as T;

describe("NopoChin v3.6 (v8-hardening) — Bảo mật Backup, Đồng bộ Cloud, PWA Cache, SEO & Học liệu HSK 2", () => {
  it("parseBackup từ chối tuyệt đối mọi gói JSON hỏng hoặc sai kiểu (không gây crash trắng trang)", () => {
    const badPayloads: unknown[] = [
      null,
      [],
      { app: "evil", state: { lessons: {}, cards: {}, xp: 0 } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: Number.NaN } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: -10 } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: 10, xpByDay: null } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: 10, settings: "bad" } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: 10, saved: "not-obj" } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: 10, decks: [null, 123] } },
      { app: "nopochin", state: { lessons: {}, cards: {}, xp: 10, notebook: 999 } },
    ];
    for (const p of badPayloads) {
      expect(parseBackup(p)).toBeNull();
    }

    // Dữ liệu hợp lệ kèm __proto__ vẫn được lọc an toàn không gây prototype pollution
    const withProto = JSON.parse('{"app":"nopochin","state":{"lessons":{},"cards":{},"xp":42,"__proto__":{"polluted":true}}}');
    const parsed = parseBackup(withProto);
    expect(parsed?.xp).toBe(42);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("compactStateForCloud rút gọn hồ sơ full 10.057 thẻ HSK 1–9 xuống dưới ngưỡng 2 MB và parseBackup đọc lại nguyên vẹn", () => {
    const sampleCard = {
      due: "2027-03-15T12:34:56.000Z",
      stability: 42.123456789,
      difficulty: 5.432109876,
      scheduled_days: 42,
      learning_steps: 0,
      reps: 8,
      lapses: 0,
      state: 2 as const,
      last_review: "2027-02-01T12:34:56.000Z",
    };
    const cards: DataState["cards"] = {};
    const lessons: DataState["lessons"] = {};
    for (let lv = 1; lv <= 7; lv++) {
      const d = readJson<LevelData>(`public/data/hsk/${lv}.json`);
      for (const l of d.lessons) {
        lessons[l.id] = { learned: true, best: 0.95, stars: 3, passed: true, updatedAt: "2026-12-25T12:00:00.000Z" };
        for (const w of l.words) cards[`w:${w.id}`] = sampleCard;
      }
    }
    const fullState: DataState = {
      ...INITIAL_PROGRESS_DATA,
      cards,
      lessons,
      xp: 50000,
      settings: DEFAULT_SETTINGS,
      onboarded: true,
    };
    const compacted = compactStateForCloud(fullState);
    const bytes = Buffer.byteLength(JSON.stringify(compacted), "utf8");
    expect(Object.keys(compacted.cards).length).toBe(10057);
    expect(bytes).toBeLessThan(2_097_152);

    const reparsed = parseBackup({ app: "nopochin", state: compacted });
    expect(reparsed).not.toBeNull();
    expect(reparsed?.cards?.["w:h1-0001"]?.learning_steps).toBe(0);
    expect(reparsed?.cards?.["w:h1-0001"]?.lapses).toBe(0);
  });

  it("mergeProgress dọn sạch tombstone cũ sau khi hồi sinh thẻ & chặn thẻ chưa ôn có due tương lai vượt tombstone", () => {
    const nowMs = Date.parse("2026-12-25T12:00:00.000Z");
    const reAdded = mergeProgress(
      { cards: { "s:ok": newCard(new Date("2026-12-22T10:00:00.000Z")) } },
      { deletedCards: { "s:ok": "2026-12-21T10:00:00.000Z" } },
      { nowMs },
    );
    expect(reAdded.cards["s:ok"]).toBeDefined();
    expect(reAdded.deletedCards?.["s:ok"]).toBeUndefined();

    const futureCard = { ...newCard(new Date("2027-02-01T00:00:00.000Z")), last_review: undefined };
    const deletedWins = mergeProgress(
      { cards: { "s:fut": futureCard } },
      { deletedCards: { "s:fut": "2026-12-25T10:00:00.000Z" } },
      { nowMs },
    );
    expect(deletedWins.cards["s:fut"]).toBeUndefined();
  });

  it("Service Worker & pinyinAudio dùng chung kho cache âm thanh bền vững, sitemap 100% trailing slash", () => {
    const sw = fs.readFileSync(path.resolve("public/sw.js"), "utf8");
    expect(PINYIN_AUDIO_CACHE).toBe("nopochin-audio-v1");
    expect(sw).toContain(`AUDIO_CACHE = "${PINYIN_AUDIO_CACHE}"`);
    expect(sw).toContain("k !== CACHE && k !== AUDIO_CACHE");

    const urls = sitemap().map((e) => e.url);
    expect(urls.length).toBeGreaterThanOrEqual(207);
    expect(urls.every((u) => u.endsWith("/"))).toBe(true);
  });

  it("95/95 chuyên đề ngữ pháp đều có mục lỗi thường gặp (mistakes) và câu ví dụ HSK 2 sạch lỗi vượt cấp nặng", () => {
    const grammar = readJson<{ slug: string; mistakes: unknown[] }[]>("src/data/grammar.json");
    expect(grammar.length).toBeGreaterThanOrEqual(95);
    expect(grammar.filter((g) => !g.mistakes?.length)).toEqual([]);

    const h1 = readJson<LevelData>("public/data/hsk/1.json").lessons.flatMap((l) => l.words);
    const h2 = readJson<LevelData>("public/data/hsk/2.json").lessons.flatMap((l) => l.words);
    const h2Map = new Map(h2.map((w) => [w.hz, w]));
    expect(h2Map.get("手")?.ex?.[0]?.zh).toBe("吃饭前要洗手。");
    expect(h2Map.get("奶茶")?.ex?.[0]?.zh).not.toContain("麻糬");
    const allowed2 = new Set([...h1, ...h2].flatMap((w) => [...w.hz]));
    const severeOut = h2.flatMap((w) =>
      (w.ex ?? []).filter((e) => [...e.zh].filter((c) => /\p{Script=Han}/u.test(c) && !allowed2.has(c)).length >= 4),
    );
    expect(severeOut).toEqual([]);
  });
});
