import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { toTraditional, equivHanzi } from "@/lib/trad";
import { tonesOf, toNumeric } from "@/lib/pinyin";
import { CORE_SYLLABLES, pinyinAudioUrl } from "@/lib/pinyinAudio";
import { seedImeIndexForTest, queryIme } from "@/lib/ime";
import { buildDictIndex, searchDictIndex } from "@/lib/dict";
import { acceptedReadings, chineseToNumber, priceToChinese, toChinese } from "@/lib/numbers";
import { stateFingerprint } from "@/store/auth";
import { DEFAULT_SETTINGS, INITIAL_PROGRESS_DATA, type DataState } from "@/store/progress";
import type { DictEntry, Word } from "@/lib/types";

describe("NopoChin v3.5 (v7-operations) — Dữ liệu, Phồn thể, IME, Từ điển, Số đếm & Sync", () => {
  it("420/420 câu Shadowing HSK 1–9 đều có bản dịch tiếng Việt", () => {
    const sents = JSON.parse(fs.readFileSync(path.resolve("public/data/sentences.json"), "utf8")) as Record<
      string,
      { zh: string; vi?: string; en?: string }[]
    >;
    const all = Object.values(sents).flat();
    expect(all.length).toBeGreaterThanOrEqual(420);
    const missing = all.filter((s) => !s.vi || !s.vi.trim());
    expect(missing).toEqual([]);
  });

  it("toàn bộ bài Giao tiếp (>= 26 bài) đều có nghĩa tiếng Việt cho mọi order_tasks", () => {
    const dDir = path.resolve("src/data/dialogues");
    const files = fs.readdirSync(dDir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThanOrEqual(26);
    const missing: string[] = [];
    for (const f of files) {
      const d = JSON.parse(fs.readFileSync(path.join(dDir, f), "utf8"));
      const pool = [...d.phrases, ...d.dialogue.lines];
      for (const t of d.order_tasks ?? []) {
        const matched = t.vi || pool.find((s: { zh: string; vi: string }) => s.zh.replace(/[，。！？、\s]/g, "") === t.zh)?.vi;
        if (!matched) missing.push(`${f}:${t.zh}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("0 mục từ HSK 1–9 bị dính Pinyin & 100% chữ Phồn thể có trong chars.json", () => {
    const chars = JSON.parse(fs.readFileSync(path.resolve("public/data/chars.json"), "utf8")) as Record<string, unknown>;
    const glued: string[] = [];
    const missingTrad: string[] = [];
    for (let lv = 1; lv <= 7; lv++) {
      const d = JSON.parse(fs.readFileSync(path.resolve(`public/data/hsk/${lv}.json`), "utf8"));
      for (const l of d.lessons) {
        for (const w of l.words as Word[]) {
          const hanLen = [...w.hz].filter((c) => /\p{Script=Han}/u.test(c)).length;
          const pyParts = (w.py || "").trim().split(/\s+/).filter(Boolean).length;
          if (hanLen >= 2 && pyParts === 1 && !/儿$/.test(w.hz)) {
            glued.push(`${w.id}:${w.hz}:${w.py}`);
          }
          if (w.tr) {
            expect(w.tr).not.toContain("旹");
            for (const c of w.tr) {
              if (/\p{Script=Han}/u.test(c) && !chars[c]) missingTrad.push(c);
            }
          }
        }
      }
    }
    expect(glued).toEqual([]);
    expect([...new Set(missingTrad)]).toEqual([]);
  });

  it("syllables.json sạch rác & CORE_SYLLABLES không chứa vận mẫu 404 hay trùng lặp", () => {
    const syls = JSON.parse(fs.readFileSync(path.resolve("public/data/syllables.json"), "utf8")) as Record<string, Record<string, string>>;
    expect(syls["xx"]).toBeUndefined();
    expect(CORE_SYLLABLES).toContain("yin");
    expect(CORE_SYLLABLES).toContain("ying");
    expect(CORE_SYLLABLES).not.toContain("in");
    expect(CORE_SYLLABLES).not.toContain("ing");
    expect(new Set(CORE_SYLLABLES).size).toBe(CORE_SYLLABLES.length);
    for (const s of CORE_SYLLABLES) {
      expect(syls[s]).toBeDefined();
      for (const t of [1, 2, 3, 4]) {
        const u = pinyinAudioUrl(s, t);
        if (u) expect(u).toContain(`/${s}${t}.mp3`);
      }
    }
  });

  it("toTraditional & equivHanzi xử lý chính xác cụm đa tự và Phồn/Giản tương đương (không dính dị thể cổ)", () => {
    expect(toTraditional("时间从学习开始")).toBe("時間從學習開始");
    expect(toTraditional("头发")).toBe("頭髮");
    expect(toTraditional("你好，你是学生吗？今年是星期几，喝一杯牛奶吃饭。")).toBe("你好，你是學生嗎？今年是星期幾，喝一杯牛奶吃飯。");
    expect(toTraditional("了解清楚以后吃一碗面")).toBe("了解清楚以後吃一碗麵");
    expect(toTraditional("工厂广告听见叶子")).toBe("工廠廣告聽見葉子");
    expect(toTraditional("可以和平法似了千")).toBe("可以和平法似了千");
    expect(toTraditional("冲泡绿茶")).toBe("沖泡綠茶");
    expect(toTraditional("文化冲击")).toBe("文化衝擊");
    expect(equivHanzi("學習", "学习")).toBe(true);
    expect(equivHanzi("時間。", "时间")).toBe(true);
    expect(equivHanzi("吃饭", "喝水")).toBe(false);

    const hsk6 = JSON.parse(fs.readFileSync(path.resolve("public/data/hsk/6.json"), "utf8"));
    const shifu = hsk6.lessons.flatMap((l: { words: Word[] }) => l.words).find((w: Word) => w.id === "h6-0970");
    expect(shifu?.hz).toBe("师父");
    expect(shifu?.vi[0]).toContain("sư phụ");
  });

  it("tonesOf & toNumeric tách được chuỗi Pinyin viết liền", () => {
    expect(tonesOf("nǐhǎo")).toEqual([3, 3]);
    expect(toNumeric("nǐhǎo")).toBe("ni3 hao3");
  });

  it("IME xếp 我是 #1 cho woshi và lọc presetCandidates không khớp Pinyin", () => {
    seedImeIndexForTest([
      ["我", "", "wo3", "tôi", 1],
      ["是", "", "shi4", "là", 1],
      ["卧室", "臥室", "wo4 shi4", "phòng ngủ", 4],
      ["犯罪", "", "fan4 zui4", "phạm tội", 5],
      ["同志", "", "tong2 zhi4", "đồng chí", 7],
    ]);
    const woshi = queryIme("woshi");
    expect(woshi.candidates[0]?.hanzi).toBe("我是");

    const fanzui = queryIme("fanzui", {
      targetWord: { id: "h5-1", hz: "犯罪", py: "fàn zuì", pn: "fan4 zui4", vi: ["phạm tội"], en: [], lv: 5 },
      pool: [
        { id: "h5-1", hz: "犯罪", py: "fàn zuì", pn: "fan4 zui4", vi: ["phạm tội"], en: [], lv: 5 },
        { id: "h7-1", hz: "同志", py: "tóng zhì", pn: "tong2 zhi4", vi: ["đồng chí"], en: [], lv: 7 },
      ],
      presetCandidates: ["同志", "犯罪"],
    });
    expect(fanzui.candidates[0]?.hanzi).toBe("犯罪");
    expect(fanzui.candidates.some((c) => c.hanzi === "同志")).toBe(false);
  });

  it("Từ điển tra chữ Hán 家 đưa 家 jiā lên #1 trước 傢 (dùng trong...) và họ Jiā", () => {
    const entries: DictEntry[] = [
      ["傢", "傢", "jia1", "dùng trong 傢伙", undefined],
      ["家", "", "Jia1", "họ Gia", undefined],
      ["家", "", "jia1", "nhà / gia đình", 1],
    ];
    const idx = buildDictIndex(entries);
    const hits = searchDictIndex(idx, "家", 10);
    expect(hits[0]?.simp).toBe("家");
    expect(hits[0]?.pn).toBe("jia1");
    expect(hits[0]?.lv).toBe(1);
  });

  it("6 quy tắc đọc số, giá tiền và khẩu ngữ rút gọn", () => {
    expect(toChinese(120000)).toBe("十二万");
    expect(priceToChinese(2.5)).toBe("两块五");
    expect(priceToChinese(9.99)).toBe("十块");
    expect(acceptedReadings(2200)).toContain("两千二百");
    expect(chineseToNumber("一百二")).toBe(120);
    expect(chineseToNumber("两千五")).toBe(2500);
    expect(chineseToNumber("三万六")).toBe(36000);
  });

  it("stateFingerprint phát hiện thay đổi settings độc lập để đẩy lên Supabase", () => {
    const a: DataState = { ...INITIAL_PROGRESS_DATA, settings: { ...DEFAULT_SETTINGS, traditional: false } };
    const b: DataState = { ...INITIAL_PROGRESS_DATA, settings: { ...DEFAULT_SETTINGS, traditional: true } };
    expect(stateFingerprint(a)).not.toBe(stateFingerprint(b));
  });
});
