import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildMockTest, isCorrect, MOCK_CONFIG, scoreMock, type MockSource } from "@/lib/mockTest";
import { redupNeutralPinyin } from "@/lib/pinyin";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import type { LevelData, Word } from "@/lib/types";

const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.resolve(rel), "utf8")) as T;

describe("đề thi thử HSK 1–4 (buildMockTest & scoreMock)", () => {
  const src = readJson<MockSource>("public/data/mock-src.json");
  const allWords: Word[] = [1, 2, 3, 4].flatMap((lv) =>
    readJson<LevelData>(`public/data/hsk/${lv}.json`).lessons.flatMap((l) => l.words),
  );

  it("sinh đủ số câu từng phần, không trùng câu gốc và đáp án hợp lệ cho HSK 1–4", () => {
    for (const lv of [1, 2, 3, 4]) {
      const cfg = MOCK_CONFIG[lv];
      const qs = buildMockTest(lv, allWords, src, 20261219 + lv);
      expect(qs.filter((q) => q.section === "nghe")).toHaveLength(cfg.nghe);
      expect(qs.filter((q) => q.section === "doc")).toHaveLength(cfg.doc);
      expect(qs.filter((q) => q.section === "viet")).toHaveLength(cfg.viet);

      const ids = new Set<string>();
      const prompts = new Set<string>();
      for (const q of qs) {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        const key = `${q.kind}:${q.audio ?? q.text ?? q.hint}:${q.prompt ?? ""}`;
        expect(prompts.has(key)).toBe(false);
        prompts.add(key);

        if (q.options) {
          expect(new Set(q.options).size).toBe(q.options.length);
          expect(q.options).toContain(q.answer);
        }
        if (q.kind === "write-order") {
          expect(q.tokens!.length).toBeGreaterThanOrEqual(3);
          expect([...q.tokens!.join("")].sort().join("")).toBe([...q.answer].sort().join(""));
        }
      }
    }
  });

  it("chấm điểm từng phần thang 100 và xét đạt ≥ 60%", () => {
    const qs = buildMockTest(1, allWords, src, 42);
    const fullAns = Object.fromEntries(qs.map((q) => [q.id, q.answer]));
    const full = scoreMock(qs, fullAns);
    expect(full.total).toBe(300);
    expect(full.max).toBe(300);
    expect(full.percent).toBe(1);
    expect(full.passed).toBe(true);

    // trả lời đúng đúng 60% mỗi phần (6/10 nghe, 6/10 đọc, 3/5 viết) -> vừa đủ đạt
    const passAns: Record<string, string> = {};
    const counts = { nghe: 0, doc: 0, viet: 0 };
    const targets = { nghe: 6, doc: 6, viet: 3 };
    for (const q of qs) {
      if (counts[q.section] < targets[q.section]) {
        passAns[q.id] = q.answer;
        counts[q.section]++;
      }
    }
    const edge = scoreMock(qs, passAns);
    expect(edge.total).toBe(180);
    expect(edge.passed).toBe(true);

    const fail = scoreMock(qs, {});
    expect(fail.total).toBe(0);
    expect(fail.passed).toBe(false);

    const sampleOrder = qs.find((q) => q.kind === "write-order")!;
    expect(isCorrect(sampleOrder, sampleOrder.answer + "。")).toBe(true);
  });
});

describe("thanh nhẹ từ lặp AA & dữ liệu v3", () => {
  it("đổi âm tiết thứ 2 sang thanh nhẹ cho động từ/danh từ thân mật, giữ nguyên phó từ/danh từ phân phối", () => {
    expect(redupNeutralPinyin("看看", "kàn kàn")).toBe("kàn kan");
    expect(redupNeutralPinyin("试试", "shì shì")).toBe("shì shi");
    expect(redupNeutralPinyin("谢谢", "xiè xiè")).toBe("xiè xie");
    expect(redupNeutralPinyin("妈妈", "mā mā")).toBe("mā ma");
    expect(redupNeutralPinyin("天天", "tiān tiān")).toBe("tiān tiān");
    expect(redupNeutralPinyin("常常", "cháng cháng")).toBe("cháng cháng");
    expect(redupNeutralPinyin("慢慢", "màn màn")).toBe("màn màn");
    expect(redupNeutralPinyin("好好", "hǎo hǎo")).toBe("hǎo hǎo");
  });

  it("bổ sung đầy đủ nghĩa gốc chữ Hán hay gặp và 100% câu ví dụ HSK 1–6 có tiếng Việt", () => {
    const chars = readJson<Record<string, { hv?: string; nv?: string }>>("public/data/chars.json");
    for (const c of ["你", "她", "们", "爸", "吧", "哪", "啤", "饮", "梯"]) {
      expect(chars[c]?.nv, `thiếu nv cho ${c}`).toBeTruthy();
      expect(chars[c]?.hv, `thiếu hv cho ${c}`).toBeTruthy();
    }
    expect(chars["你"].hv).toBe("nhĩ");
    expect(chars["胳"].hv).toBe("các");

    for (let lv = 1; lv <= 6; lv++) {
      const d = readJson<LevelData>(`public/data/hsk/${lv}.json`);
      for (const l of d.lessons) {
        for (const w of l.words) {
          for (const e of w.ex ?? []) {
            expect(e.vi, `HSK ${lv} ${w.hz} thiếu bản dịch: ${e.zh}`).toBeTruthy();
          }
        }
      }
    }
  });
});

describe("SEO sitemap & robots", () => {
  it("sitemap liệt kê đầy đủ các trang công khai và loại trừ trang in", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(entries.length).toBeGreaterThanOrEqual(135);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.some((u) => u.endsWith("/thi-thu/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/lo-trinh/ngu-phap/ba-xu-tri/"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/doc/hsk6-01-cha-wenhua/"))).toBe(true);
    expect(urls.every((u) => u.endsWith("/"))).toBe(true);
    expect(urls.some((u) => u.includes("/in/"))).toBe(false);
  });

  it("robots cho phép lập chỉ mục trang công khai và chặn /in/, /auth/", () => {
    const r = robots();
    expect(r.sitemap).toMatch(/\/sitemap\.xml$/);
    expect(r.rules).toMatchObject({ userAgent: "*", allow: "/", disallow: ["/in/", "/auth/", "/api/"] });
  });
});
