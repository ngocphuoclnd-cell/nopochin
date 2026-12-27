import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { STARTER_DAYS, countCompletedStarterDays, getNextStarterDay } from "@/lib/starterCourse";
import { computeTodayPlan } from "@/lib/todayPlan";
import { normalizePinyinAudioKey, pinyinAudioUrl } from "@/lib/pinyinAudio";
import { dialoguesForLevel, grammarForWord, keywordsForGrammar, readingsForLevel } from "@/lib/crossLinks";
import { findRadicalVi } from "@/lib/radicals";
import { buildImeCandidates, buildQuestion, plainImePinyin } from "@/lib/quiz";
import { detectPitchHz, evaluateToneContour } from "@/lib/pitch";
import { checkSentenceOffline, replyRoleplayOffline } from "@/lib/aiTutor";
import {
  commitTrailingPinyin,
  mapChinesePunctuation,
  queryIme,
  seedImeIndexForTest,
  segmentPinyin,
  unfoldVietnameseTelex,
} from "@/lib/ime";
import sitemap from "@/app/sitemap";
import type { DictEntry, LevelData, Word } from "@/lib/types";

const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.resolve(rel), "utf8")) as T;

/** Tạo khung sóng âm điều hòa (F0 + họa âm bậc 2) để kiểm thử bộ tách cao độ */
function makeHarmonicFrame(freqHz: number, sampleRate = 44100, length = 2048): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    buf[i] = 0.6 * Math.sin(2 * Math.PI * freqHz * t) + 0.2 * Math.sin(4 * Math.PI * freqHz * t);
  }
  return buf;
}

describe("Lớp 1 — Chặng 0 (7 Ngày Nhập Môn) & Âm Pinyin chuẩn Bắc Kinh cố định", () => {
  it("đủ 7 ngày nhập môn từ thanh điệu tới câu đầu tiên, dữ liệu bài tập hợp lệ 100%", () => {
    expect(STARTER_DAYS).toHaveLength(7);
    STARTER_DAYS.forEach((d, idx) => {
      expect(d.day).toBe(idx + 1);
      expect(d.id).toBe(`starter-${idx + 1}`);
      expect(d.quiz.length).toBeGreaterThanOrEqual(5);
      for (const q of d.quiz) {
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(q.explain.length).toBeGreaterThan(10);
      }
    });
  });

  it("TodayPlan tự động ưu tiên bài Nhập môn khi bật beginnerMode và chuyển sang HSK 1 sau khi tốt nghiệp", () => {
    const planDay1 = computeTodayPlan({
      dueNow: 0,
      totalCards: 0,
      nextLesson: { level: 1, lesson: 1 },
      beginnerMode: true,
      lessons: {},
    });
    expect(planDay1[1].href).toBe("/lo-trinh/nhap-mon/1/");
    expect(planDay1[1].title).toContain("Nhập môn Ngày 1/7");

    const allStarterDone = Object.fromEntries(STARTER_DAYS.map((d) => [d.id, { passed: true }]));
    expect(countCompletedStarterDays(allStarterDone)).toBe(7);
    expect(getNextStarterDay(allStarterDone)).toBeNull();

    const planGraduated = computeTodayPlan({
      dueNow: 0,
      totalCards: 10,
      nextLesson: { level: 1, lesson: 1 },
      beginnerMode: true,
      lessons: allStarterDone,
    });
    expect(planGraduated[1].href).toContain("/lo-trinh/hsk/1/hoc/");
  });

  it("ánh xạ URL âm chuẩn Pinyin xử lý đúng ü/lv/nv -> luu/nuu và chặn trước 26 âm hiếm để tránh lỗi 404", () => {
    expect(normalizePinyinAudioKey("ma", 1)).toBe("ma1");
    expect(normalizePinyinAudioKey("lv", 4)).toBe("luu4");
    expect(normalizePinyinAudioKey("nü", 3)).toBe("nuu3");
    expect(normalizePinyinAudioKey("lve", 4)).toBe("luue4");
    expect(pinyinAudioUrl("zhai", 4)).toBeNull(); // nằm trong NO_MP3 -> fallback sang TTS không gây 404
    expect(pinyinAudioUrl("ma", 5)).toBeNull();   // thanh nhẹ -> fallback TTS
    expect(pinyinAudioUrl("qi", 1)).toContain("/mp3/qi1.mp3");
  });
});

describe("Lớp 2 — Liên kết chéo 4 chiều & Bộ gõ Pinyin chọn chữ Hán đồng âm (IME)", () => {
  it("liên kết chính xác từ vựng HSK sang chuyên đề ngữ pháp, hội thoại và bài đọc cùng cấp", () => {
    expect(grammarForWord("把").some((g) => g.titleZh.includes("把"))).toBe(true);
    expect(grammarForWord("比").some((g) => g.titleZh.includes("比"))).toBe(true);
    expect(grammarForWord("既然").some((g) => g.level === 4)).toBe(true);
    expect(keywordsForGrammar({ title: "Câu chữ 把", titleZh: "“把”字句", structures: ["S + 把 + O + V + 了"] })).toContain("把");
    expect(dialoguesForLevel(4, 1).length).toBeGreaterThan(0);
    expect(readingsForLevel(7, 0).length).toBeGreaterThan(0);
  });

  it("chuẩn hóa Pinyin bộ gõ IME và ưu tiên ứng viên chữ Hán đồng âm (vd: 在 vs 再)", () => {
    expect(plainImePinyin("nǚ hái")).toBe("nvhai");
    expect(plainImePinyin("xué xí")).toBe("xuexi");

    const hsk1 = readJson<LevelData>("public/data/hsk/1.json").lessons.flatMap((l) => l.words);
    const zai: Word = hsk1.find((w) => w.hz === "在")!;
    const cands = buildImeCandidates(zai, hsk1, 5);
    expect(cands).toContain("在");
    expect(cands).toContain("再");

    const q = buildQuestion(zai, "typing", hsk1, 0);
    expect(q.type).toBe("typing");
    expect(q.answer).toBe("在");
    expect(q.candidates).toContain("在");
  });
});

describe("Lớp 3 — Đo cao độ Thanh điệu (Web Audio F0) & Trợ lý AI chấm câu", () => {
  it("tách chính xác tần số F0 và phân loại đúng cả 4 thanh điệu từ sóng âm tổng hợp", () => {
    const sr = 44100;
    const f220 = detectPitchHz(makeHarmonicFrame(220, sr), sr);
    expect(f220).not.toBeNull();
    expect(Math.abs((f220 ?? 0) - 220)).toBeLessThan(3);

    // Thanh 1: cao và phẳng (240 Hz đều)
    const t1Frames = Array.from({ length: 24 }, () => detectPitchHz(makeHarmonicFrame(240, sr), sr));
    const r1 = evaluateToneContour(1, t1Frames);
    expect(r1.detectedTone).toBe(1);
    expect(r1.score).toBeGreaterThanOrEqual(80);

    // Thanh 2: đi lên từ 155 Hz -> 250 Hz
    const t2Frames = Array.from({ length: 24 }, (_, i) =>
      detectPitchHz(makeHarmonicFrame(155 + (95 * i) / 23, sr), sr),
    );
    const r2 = evaluateToneContour(2, t2Frames);
    expect(r2.detectedTone).toBe(2);
    expect(r2.score).toBeGreaterThanOrEqual(80);

    // Thanh 3: hạ trầm xuống đáy rồi vòng lên (185 -> 118 -> 205 Hz)
    const t3Frames = Array.from({ length: 24 }, (_, i) => {
      const u = i / 23;
      const hz = u < 0.5 ? 185 - (u / 0.5) * 67 : 118 + ((u - 0.5) / 0.5) * 87;
      return detectPitchHz(makeHarmonicFrame(hz, sr), sr);
    });
    const r3 = evaluateToneContour(3, t3Frames);
    expect(r3.detectedTone).toBe(3);
    expect(r3.score).toBeGreaterThanOrEqual(80);

    // Thanh 4: rơi mạnh từ 260 Hz -> 125 Hz
    const t4Frames = Array.from({ length: 24 }, (_, i) =>
      detectPitchHz(makeHarmonicFrame(260 - (135 * i) / 23, sr), sr),
    );
    const r4 = evaluateToneContour(4, t4Frames);
    expect(r4.detectedTone).toBe(4);
    expect(r4.score).toBeGreaterThanOrEqual(80);
  });

  it("bộ chấm câu Offline bắt chính xác các lỗi dịch từng chữ Việt -> Trung và hội thoại dự phòng hoạt động mượt", () => {
    const trapTime = checkSentenceOffline({ sentence: "我去北京明天", level: 1 });
    expect(trapTime.isNatural).toBe(false);
    expect(trapTime.correctedZh).toContain("我明天去北京");
    expect(trapTime.vietnameseTrapVi).toContain("明天");

    const trapShi = checkSentenceOffline({ sentence: "我是很忙。", level: 1 });
    expect(trapShi.isNatural).toBe(false);
    expect(trapShi.correctedZh).toBe("我很忙。");

    const goodJiran = checkSentenceOffline({
      sentence: "既然你喜欢这本书，我们就买吧。",
      target: "既然…就…",
      level: 4,
    });
    expect(goodJiran.vietnameseTrapVi).toBeUndefined();
    expect(goodJiran.isNatural).toBeNull();
    expect(goodJiran.score).toBeNull();

    const rp = replyRoleplayOffline({
      scenarioId: "tra-sua",
      scenarioTitle: "Gọi trà sữa",
      aiPersona: "Nhân viên",
      level: 1,
      history: [],
      userMessage: "我想喝一杯奶茶。",
    });
    expect(rp.replyZh.length).toBeGreaterThan(2);
  });

  it("sitemap xuất đầy đủ đường dẫn khóa 7 Ngày Nhập Môn và Trợ lý AI (>= 207 URL)", () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls.length).toBeGreaterThanOrEqual(207);
    expect(urls.some((u) => u.endsWith("/lo-trinh/nhap-mon/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/lo-trinh/nhap-mon/7/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/cong-cu/tro-ly-ai/"))).toBe(true);
  });

  it("chuẩn hóa 100% từ đa âm HSK, ký hiệu ü và âm Hán Việt ngữ cảnh (học sinh, kinh tế, hiệu trưởng, ngân hàng, âm nhạc / khoái lạc)", () => {
    const all: Word[] = [1, 2, 3, 4, 5, 6, 7].flatMap((lv) =>
      readJson<LevelData>(`public/data/hsk/${lv}.json`).lessons.flatMap((l) => l.words),
    );
    const byHz = new Map(all.map((w) => [w.hz, w]));
    for (const w of all) {
      expect(w.py, `Còn sót u: hoặc ˙ ở ${w.hz}`).not.toMatch(/u:|˙/i);
    }
    expect(byHz.get("便宜")?.py).toBe("pián yi");
    expect(byHz.get("脏")?.py).toBe("zāng");
    expect(byHz.get("结果")?.py).toBe("jié guǒ");
    expect(byHz.get("重点")?.py).toBe("zhòng diǎn");
    expect(byHz.get("大夫")?.py).toBe("dài fu");
    expect(byHz.get("空地")?.py).toBe("kòng dì");

    expect(byHz.get("学生")?.hv).toBe("học sinh");
    expect(byHz.get("经济")?.hv).toBe("kinh tế");
    expect(byHz.get("校长")?.hv).toBe("hiệu trưởng");
    expect(byHz.get("长期")?.hv).toBe("trường kỳ");
    expect(byHz.get("银行")?.hv).toBe("ngân hàng");
    expect(byHz.get("音乐")?.hv).toBe("âm nhạc");
    expect(byHz.get("快乐")?.hv).toBe("khoái lạc");
  });
});

function parseCssVars(cssText: string, selector: string): Record<string, string> {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = cssText.match(new RegExp(`${esc}\\s*\\{([\\s\\S]*?)\\}`));
  if (!m) return {};
  const out: Record<string, string> = {};
  for (const [, k, v] of m[1].matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)) {
    out[k] = v.toLowerCase();
  }
  return out;
}

function wcagContrast(hexA: string, hexB: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const l1 = lum(hexA);
  const l2 = lum(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("Giao diện Tối Sơn Mài Đêm — Chuẩn độ tương phản quang học WCAG AAA & Bảo toàn Light Mode", () => {
  it("giữ bảng màu chính và đảm bảo độ tương phản chữ ở cả hai giao diện", () => {
    const css = fs.readFileSync(path.resolve("src/app/globals.css"), "utf8");
    const light = parseCssVars(css, ":root");
    const dark = parseCssVars(css, '[data-theme="dark"]');

    // Giữ bảng màu chủ đạo (Giấy Tuyên - Đỏ Táo Tàu - Vàng Kim)
    expect(light["bg"]).toBe("#f7f1e5");
    expect(light["surface"]).toBe("#fffdf8");
    expect(light["ink"]).toBe("#2a211c");
    expect(light["primary"]).toBe("#8e1f2b");
    expect(light["gold"]).toBe("#c9a54a");
    for (const color of ["jade", "muted"]) {
      for (const bg of ["bg", "surface", "jade-soft", "bg-soft"]) {
        expect(wcagContrast(light[color], light[bg])).toBeGreaterThanOrEqual(4.5);
      }
    }

    // 4 tầng nền tối phải tách bạch rõ ràng
    expect(wcagContrast(dark["surface"], dark["bg"])).toBeGreaterThan(1.09);
    expect(wcagContrast(dark["bg-soft"], dark["surface"])).toBeGreaterThan(1.12);
    expect(wcagContrast(dark["border"], dark["surface"])).toBeGreaterThan(1.45);

    // Chữ chính & phụ đạt chuẩn AAA (>= 7:1)
    expect(wcagContrast(dark["ink"], dark["bg"])).toBeGreaterThanOrEqual(14);
    expect(wcagContrast(dark["ink"], dark["surface"])).toBeGreaterThanOrEqual(13);
    expect(wcagContrast(dark["muted"], dark["bg"])).toBeGreaterThanOrEqual(7);
    expect(wcagContrast(dark["muted"], dark["surface"])).toBeGreaterThanOrEqual(7);

    // Nền nút chính (Đỏ Sơn Mài) vs Chữ nhấn (Chu Sa sáng)
    expect(wcagContrast(dark["on-primary"], dark["primary"])).toBeGreaterThanOrEqual(7);
    expect(wcagContrast(dark["primary-fg"], dark["surface"])).toBeGreaterThanOrEqual(7);
    expect(wcagContrast(dark["primary-fg"], dark["primary-soft"])).toBeGreaterThanOrEqual(6.5);
    expect(wcagContrast(dark["primary-fg"], dark["gold-soft"])).toBeGreaterThanOrEqual(6);

    // Vàng kim, Ngọc bích, Cảnh báo và 5 màu Thanh điệu trên nền thẻ tối
    expect(wcagContrast(dark["gold"], dark["surface"])).toBeGreaterThanOrEqual(9);
    expect(wcagContrast(dark["jade"], dark["jade-soft"])).toBeGreaterThanOrEqual(7);
    expect(wcagContrast(dark["danger"], dark["danger-soft"])).toBeGreaterThanOrEqual(7);
    for (const t of ["tone1", "tone2", "tone3", "tone4", "tone5"]) {
      expect(wcagContrast(dark[t], dark["surface"]), `Màu ${t} quá chìm`).toBeGreaterThanOrEqual(6.5);
    }

    // Toàn bộ 7 cấp HSK (đặc biệt HSK 7-9) nổi rõ cả chữ nhãn (--lv*-fg) lẫn huy hiệu (--lv*)
    for (let lv = 1; lv <= 7; lv++) {
      expect(wcagContrast(dark[`lv${lv}-fg`], dark["surface"]), `Chữ HSK ${lv} chìm`).toBeGreaterThanOrEqual(6.5);
      expect(wcagContrast("#ffffff", dark[`lv${lv}`]), `Huy hiệu HSK ${lv} chìm`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("Bộ gõ Pinyin Chuẩn Bản Xứ Thống Nhất (Native Chinese IME — 30.000 từ)", () => {
  it("tách âm tiết, xếp hạng tần suất, ghép cả câu, chọn từng phần (局部上屏), gõ tắt chữ đầu, khử Unikey Telex và đổi dấu câu Trung", () => {
    const coreEntries = readJson<DictEntry[]>("public/data/dict-core.json");
    seedImeIndexForTest(coreEntries);

    // 1. Tách âm tiết Pinyin viết liền & dấu nháy tách âm
    expect(segmentPinyin("womingtianqubeijing")).toEqual(["wo", "ming", "tian", "qu", "bei", "jing"]);
    expect(segmentPinyin("xi'an")).toEqual(["xi", "an"]);

    // 2. Xếp hạng tần suất chữ đồng âm chuẩn bản xứ + đủ ứng viên để lật nhiều trang (5 chữ/trang)
    const shi = queryIme("shi");
    expect(shi.candidates[0]?.hanzi).toBe("是");
    expect(shi.candidates.slice(0, 5).map((c) => c.hanzi)).toEqual(expect.arrayContaining(["是", "时", "事", "十", "试"]));
    expect(shi.candidates.length).toBeGreaterThanOrEqual(20);

    const de = queryIme("de");
    expect(de.candidates[0]?.hanzi).toBe("的");
    expect(de.candidates.slice(0, 5).map((c) => c.hanzi)).toEqual(expect.arrayContaining(["的", "得", "地"]));

    // 3. Ghép cả câu (整句输入) & Chốt từng phần đầu (局部上屏 - Partial Commit)
    const full = queryIme("womingtianqubeijing");
    expect(full.segmented).toBe("wo'ming'tian'qu'bei'jing");
    expect(full.candidates[0]?.hanzi).toBe("我明天去北京");
    expect(full.candidates[0]?.consumeLen).toBe("womingtianqubeijing".length);
    const partialWo = full.candidates.find((c) => c.hanzi === "我");
    expect(partialWo?.consumeLen).toBe(2);

    // 4. Gõ tắt chữ cái đầu (Giản bính - 简拼) & phím v = ü
    expect(queryIme("nh").candidates.map((c) => c.hanzi)).toContain("你好");
    expect(queryIme("xx").candidates.map((c) => c.hanzi)).toEqual(expect.arrayContaining(["谢谢", "学习"]));
    expect(queryIme("dbq").candidates.map((c) => c.hanzi)).toContain("对不起");
    expect(queryIme("nv").candidates.slice(0, 5).map((c) => c.hanzi)).toContain("女");

    // 5. Khử nhầm dấu Tiếng Việt khi người học quên tắt Unikey Telex
    expect(unfoldVietnameseTelex("ưo").telexDetected).toBe(true);
    expect(queryIme("ưo").candidates[0]?.hanzi).toBe("我");
    expect(queryIme("láohi").candidates.map((c) => c.hanzi)).toContain("老师");
    expect(queryIme("màan").candidates.map((c) => c.hanzi)).toContain("麻烦");

    // 6. Đổi dấu câu chuẩn tiếng Trung & tự chốt Pinyin gõ dở cuối câu
    expect(mapChinesePunctuation(".", "好")).toBe("。");
    expect(mapChinesePunctuation(".", "3")).toBeNull();
    expect(mapChinesePunctuation(",", "你")).toBe("，");
    expect(mapChinesePunctuation("?", "吗")).toBe("？");
    expect(commitTrailingPinyin("我去beijing")).toBe("我去北京");
  });
});

describe("Tối ưu Sư phạm & Trải nghiệm Người mới từ con số 0 (Plan v8)", () => {
  it("HSK 1 Bài 1 mở đầu bằng từ chào hỏi thân thiện, bảo toàn 100% ID thẻ SRS (h1-0001..h1-0294), sạch nghĩa Việt và không lẫn từ HSK 5 trong ví dụ", () => {
    const hsk1 = readJson<LevelData>("public/data/hsk/1.json");
    const allWords = hsk1.lessons.flatMap((l) => l.words);
    expect(hsk1.wordCount).toBe(294);
    expect(allWords).toHaveLength(294);

    // Bảo toàn tuyệt đối w.id gốc để không lệch thẻ SRS đã đồng bộ đám mây
    const byId = new Map(allWords.map((w) => [w.id, w]));
    expect(byId.size).toBe(294);
    expect(byId.get("h1-0001")?.hz).toBe("的");
    expect(byId.get("h1-0002")?.hz).toBe("了");

    // Bài 1 phải là nhóm từ Chào hỏi & Lịch sự, không đẩy hư từ 的 / 了 lên thẻ đầu tiên
    const lesson1Hz = hsk1.lessons[0].words.map((w) => w.hz);
    expect(hsk1.lessons[0].title).toContain("Chào hỏi");
    expect(lesson1Hz).toEqual(expect.arrayContaining(["我", "你", "好", "谢谢", "再见"]));
    expect(lesson1Hz).not.toContain("的");
    expect(lesson1Hz).not.toContain("了");

    // Nghĩa Việt sư phạm rõ ràng cho các từ nền tảng
    const byHz = new Map(allWords.map((w) => [w.hz, w]));
    expect(byHz.get("在")?.vi[0]).toContain("ở");
    expect(byHz.get("很")?.vi[0]).toContain("rất");
    expect(byHz.get("米饭")?.vi[0]).toContain("cơm");
    expect(byHz.get("他")?.vi[0]).not.toContain("…");

    // Câu ví dụ của Bài 1..10 HSK 1 không còn chứa từ HSK 5 "不见得"
    for (const l of hsk1.lessons.slice(0, 10)) {
      for (const w of l.words) {
        for (const ex of w.ex ?? []) {
          expect(ex.zh, `Ví dụ của ${w.hz} còn chứa 不见得`).not.toContain("不见得");
        }
      }
    }

    // grammarForWord tôn trọng trần cấp độ HSK của từ đang học & findRadicalVi dịch đúng bộ thủ tiếng Việt
    expect(grammarForWord("不", 1).every((g) => g.level <= 2)).toBe(true);
    expect(grammarForWord("在", 1).every((g) => g.level <= 2)).toBe(true);
    expect(findRadicalVi("亻")?.meaning).toContain("con người");
  });
});
