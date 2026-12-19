import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildDictIndex, searchDictIndex } from "@/lib/dict";
import { resolveNextHskTarget } from "@/lib/nextLesson";
import { buildMockTest, type MockSource } from "@/lib/mockTest";
import { useProgress } from "@/store/progress";
import type { CharInfo, DictEntry, LevelData, Word } from "@/lib/types";

const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.resolve(rel), "utf8")) as T;

describe("NopoChin v3.4 — Kiểm toán học liệu, Từ điển 4 chiều, Tiến độ & Thi thử", () => {
  it("chuẩn hóa đúng nghĩa vi[0], Pinyin thanh nhẹ & câu ví dụ giao tiếp cho các từ dễ sai ở HSK 1–2", () => {
    const hsk1 = readJson<LevelData>("public/data/hsk/1.json").lessons.flatMap((l) => l.words);
    const hsk2 = readJson<LevelData>("public/data/hsk/2.json").lessons.flatMap((l) => l.words);
    const by1 = new Map(hsk1.map((w) => [w.hz, w]));
    const by2 = new Map(hsk2.map((w) => [w.hz, w]));

    expect(by1.get("年")?.vi[0]).toBe("năm");
    expect(by1.get("月")?.vi[0]).toBe("tháng");
    expect(by1.get("日")?.vi[0]).toBe("ngày");
    expect(by1.get("回")?.vi[0]).toContain("về");
    expect(by1.get("玩")?.vi[0]).toContain("chơi");
    expect(by1.get("东西")?.py).toBe("dōng xi");
    expect(by1.get("东西")?.vi[0]).toContain("đồ");
    expect(by1.get("没关系")?.py).toBe("méi guān xi");
    expect(by1.get("没关系")?.hv).toBe("một quan hệ");
    expect(by1.get("不客气")?.pos).toEqual(["l"]);
    expect(by1.get("谢谢")?.ex?.[0]?.zh).toBe("你好，谢谢你！");
    expect(by1.get("不客气")?.ex?.[0]?.zh).not.toContain("出洋相");
    expect(by1.get("再见")?.ex?.[0]?.zh).not.toContain("再见面");
    expect(by1.get("下课")?.ex?.[0]?.zh).not.toContain("一下课文");

    expect(by2.get("告诉")?.vi[0]).toContain("nói với");
    expect(by2.get("下面")?.vi[0]).toContain("bên dưới");
    expect(by2.get("妻子")?.py).toBe("qī zi");
    expect(by2.get("妻子")?.vi[0]).toBe("vợ");
    expect(by2.get("跟")?.vi[0]).toContain("cùng");
    expect(by2.get("有时")?.ex?.[0]?.zh).not.toContain("有时间");

    // Kiểm tra toàn bộ 10.057 mục từ không còn mảnh cụt Đài Loan / biến thể tự tham chiếu / câu dịch xưng hô mày-tao
    for (let lv = 1; lv <= 7; lv++) {
      const d = readJson<LevelData>(`public/data/hsk/${lv}.json`);
      for (const l of d.lessons) {
        for (const w of l.words) {
          expect(w.vi[0], `HSK${lv} ${w.hz} vi[0] rỗng hoặc dính ghi chú phát âm`).not.toMatch(
            /^(cũng (?:đọc|phát âm)|tiếng Đài Loan|cách (?:đọc|phát âm) ở Đài Loan)/i,
          );
          for (const e of w.ex ?? []) {
            expect(e.zh).not.toContain("得标");
            expect(e.vi ?? "").not.toMatch(/(?<!lông\s)\bmày\b|\btao(?!\s+nhã)\b/i);
          }
        }
      }
    }

    // chars.json ưu tiên nghĩa tiếng Việt hiện đại thay cho nghĩa cổ Thiều Chửu
    const chars = readJson<Record<string, CharInfo>>("public/data/chars.json");
    expect(chars["您"]?.nv).not.toMatch(/Mày/);
    expect(chars["没"]?.nv).toContain("không");
  });

  it("24 bài đọc và 24 bài giao tiếp không còn gộp nhầm token tiếng lóng (几号, 我去, 真香, 水电, 龙井)", () => {
    for (const dir of ["src/data/reading", "src/data/dialogues"]) {
      for (const f of fs.readdirSync(path.resolve(dir)).filter((x) => x.endsWith(".json"))) {
        const doc = readJson<{
          paragraphs?: { tokens: { t: string; vi?: string }[] }[];
          phrases?: { tokens: { t: string; vi?: string }[] }[];
          dialogue?: { lines: { tokens: { t: string; vi?: string }[] }[] };
        }>(`${dir}/${f}`);
        const groups = [
          ...(doc.paragraphs?.map((p) => p.tokens) ?? []),
          ...(doc.phrases?.map((p) => p.tokens) ?? []),
          ...(doc.dialogue?.lines.map((l) => l.tokens) ?? []),
        ];
        for (const tks of groups) {
          for (const tk of tks) {
            expect(tk.vi ?? "", `${f} token ${tk.t}`).not.toMatch(/\((?:slang|tiếng lóng)\)|heroin/i);
            expect(["几号", "我去", "真香"]).not.toContain(tk.t);
          }
        }
      }
    }
  });

  it("bộ máy Từ điển 4 chiều: tra Pinyin có dấu, Pinyin số thanh, âm Hán Việt và nghĩa Việt ưu tiên HSK", () => {
    const core = readJson<DictEntry[]>("public/data/dict-core.json");
    const chars = readJson<Record<string, CharInfo>>("public/data/chars.json");
    const idx = buildDictIndex(core, chars);

    expect(searchDictIndex(idx, "mǎ", 5)[0]?.simp).toBe("马");
    expect(searchDictIndex(idx, "ma3", 5)[0]?.simp).toBe("马");
    expect(searchDictIndex(idx, "nǐ hǎo", 5)[0]?.simp).toBe("你好");
    expect(searchDictIndex(idx, "nhĩ hảo", 5)[0]?.simp).toBe("你好");
    expect(searchDictIndex(idx, "tiên sinh", 5)[0]?.simp).toBe("先生");
    expect(searchDictIndex(idx, "học tập", 5).slice(0, 2).map((x) => x.simp)).toContain("学习");

    const comTop = searchDictIndex(idx, "cơm", 5).map((x) => x.simp);
    expect(comTop.slice(0, 3)).toContain("米饭");
  });

  it("resolveNextHskTarget chặn Bài 0, chuyển sang Bài tập sau Học thẻ, tự lên cấp mới & upsertDeck xóa thẻ mồ côi", () => {
    // Kẹp Bài 0 -> Bài 1
    const clamped = resolveNextHskTarget({}, { level: 1, lesson: 0 });
    expect(clamped.lesson).toBe(1);
    expect(clamped.href).toBe("/lo-trinh/hsk/1/hoc/?bai=1");

    // Đã học thẻ nhưng chưa đỗ bài tập -> dẫn vào /bai-tap
    const quizStep = resolveNextHskTarget({ "h1-l001": { learned: true, passed: false } }, { level: 1, lesson: 1 });
    expect(quizStep.step).toBe("quiz");
    expect(quizStep.href).toBe("/lo-trinh/hsk/1/bai-tap/?bai=1");

    // Đã đỗ Bài 1 -> tự nhảy Bài 2
    const nextStep = resolveNextHskTarget({ "h1-l001": { learned: true, passed: true } }, { level: 1, lesson: 1 });
    expect(nextStep.level).toBe(1);
    expect(nextStep.lesson).toBe(2);

    // Đã hoàn thành toàn bộ 29 bài HSK 1 -> tự động chuyển sang HSK 2 · Bài 1 (không tràn Bài 30!)
    const allHsk1 = Object.fromEntries(Array.from({ length: 29 }, (_, i) => [`h1-l${String(i + 1).padStart(3, "0")}`, { passed: true }]));
    const gradHsk1 = resolveNextHskTarget(allHsk1, { level: 1, lesson: 29 });
    expect(gradHsk1.level).toBe(2);
    expect(gradHsk1.lesson).toBe(1);

    // Dọn thẻ FSRS mồ côi khi xóa thẻ lẻ khỏi bộ thẻ tự tạo
    const st = useProgress.getState();
    st.resetAll();
    useProgress.getState().upsertDeck({
      id: "dk1",
      name: "Test",
      createdAt: new Date().toISOString(),
      cards: [
        { id: "c1", front: "好", back: "tốt" },
        { id: "c2", front: "学", back: "học" },
      ],
    });
    useProgress.getState().addToReview("d:dk1:c1");
    useProgress.getState().addToReview("d:dk1:c2");
    expect(Object.keys(useProgress.getState().cards)).toEqual(["d:dk1:c1", "d:dk1:c2"]);
    // Xóa c2 khỏi bộ thẻ -> d:dk1:c2 phải biến mất khỏi cards
    useProgress.getState().upsertDeck({
      id: "dk1",
      name: "Test",
      createdAt: new Date().toISOString(),
      cards: [{ id: "c1", front: "好", back: "tốt" }],
    });
    expect(Object.keys(useProgress.getState().cards)).toEqual(["d:dk1:c1"]);
  });

  it("đề thi thử HSK 1 chỉ lấy câu và câu đáp nhiễu nằm trọn trong từ vựng HSK 1", () => {
    const src = readJson<MockSource>("public/data/mock-src.json");
    const hsk1Words: Word[] = readJson<LevelData>("public/data/hsk/1.json").lessons.flatMap((l) => l.words);
    const hsk1Chars = new Set([...hsk1Words.map((w) => w.hz).join("")]);
    const hsk1DialogueLines = new Set(src.dialogues.filter((d) => d.level <= 1).flatMap((d) => d.lines.map((l) => l.zh)));
    const qs = buildMockTest(1, hsk1Words, src, 20261220);
    for (const q of qs) {
      if (q.kind === "listen-reply" || q.kind === "read-reply") {
        for (const opt of q.options ?? []) {
          expect(hsk1DialogueLines.has(opt), `Đáp án nhiễu vượt cấp HSK 1: ${opt}`).toBe(true);
        }
      }
      if (q.kind === "listen-meaning" || q.kind === "listen-tf" || q.kind === "read-fill") {
        const text = q.audio ?? q.text ?? "";
        const outChars = [...text].filter((c) => /\p{Script=Han}/u.test(c) && !hsk1Chars.has(c));
        expect(outChars.length, `Câu HSK 1 có chữ vượt cấp: ${text} (${outChars.join("")})`).toBe(0);
      }
    }
  });
});
