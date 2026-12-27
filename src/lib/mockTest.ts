import { matchesOrder } from "./sentenceOrder";
// Sinh đề thi thử mô phỏng dạng bài HSK 3.0 từ dữ liệu NopoChin (không phải đề chính thức).
import { passedMock } from "./assessment";
import { clozeText } from "./cloze";
import type { Word } from "@/lib/types";
import { equivHanzi } from "@/lib/trad";

export type MockSection = "nghe" | "doc" | "viet";
export type MockKind = "listen-meaning" | "listen-tf" | "listen-reply" | "read-fill" | "read-reply" | "read-passage" | "write-order" | "write-hanzi";

export interface MockQ {
  id: string;
  section: MockSection;
  kind: MockKind;
  audio?: string;      // câu được đọc (phần nghe)
  audioPy?: string;    // pinyin ngữ cảnh đã chuẩn hóa cho phần nghe
  text?: string;       // câu/đoạn hiển thị
  prompt?: string;
  textPy?: string;     // pinyin ngữ cảnh cho câu hiển thị
  hint?: string;       // gợi ý (pinyin, nghĩa)
  options?: string[];
  answer: string;
  answerPy?: string;   // pinyin ngữ cảnh của đáp án
  tokens?: string[];   // sắp xếp câu
  explain?: string;    // bản dịch / giải thích khi xem lại
}

export interface MockConfig { nghe: number; doc: number; viet: number; minutes: number }
export const MOCK_CONFIG: Record<number, MockConfig> = {
  1: { nghe: 10, doc: 10, viet: 5, minutes: 20 },
  2: { nghe: 15, doc: 15, viet: 5, minutes: 30 },
  3: { nghe: 20, doc: 20, viet: 10, minutes: 45 },
  4: { nghe: 20, doc: 20, viet: 10, minutes: 55 },
  5: { nghe: 25, doc: 25, viet: 10, minutes: 65 },
  6: { nghe: 25, doc: 25, viet: 10, minutes: 75 },
  7: { nghe: 25, doc: 25, viet: 15, minutes: 90 },
};

export const SECTION_LABEL: Record<MockSection, string> = { nghe: "Nghe 听力", doc: "Đọc 阅读", viet: "Viết 书写" };
export const KIND_LABEL: Record<MockKind, string> = {
  "listen-meaning": "Nghe câu, chọn nghĩa đúng",
  "listen-tf": "Nghe câu, nghĩa bên dưới đúng hay sai?",
  "listen-reply": "Nghe câu nói, chọn câu đáp phù hợp",
  "read-fill": "Chọn từ điền vào chỗ trống",
  "read-reply": "Chọn câu đáp phù hợp",
  "read-passage": "Đọc đoạn văn, chọn nội dung đúng",
  "write-order": "Sắp xếp thành câu đúng",
  "write-hanzi": "Nhìn pinyin, viết chữ Hán",
};

export interface MockSource {
  dialogues: { level: number; lines: { role: number; zh: string; vi: string }[] }[];
  passages: { level: number; zh: string; vi: string; questions?: { prompt: string; options: string[]; why: string }[] }[];
}

/** bộ sinh số ngẫu nhiên có seed (để test lặp lại được) */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1_000_000) / 1_000_000; };
}

function shuffle<T>(a: T[], r: () => number): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

function pickDistinct(pool: string[], exclude: string, n: number, r: () => number): string[] {
  const out: string[] = [];
  const seen = new Set([exclude]);
  for (const s of shuffle(pool, r)) { if (!seen.has(s)) { seen.add(s); out.push(s); } if (out.length >= n) break; }
  return out;
}

interface Sent { fill?: string; zh: string; py?: string; vi: string; tk?: string[]; word: Word }

// Keep only the last few local exams. Store source strings, never the learner's answers.
export function mockHistory(qs: MockQ[], previous: string[]) {
  const keys = qs.map(q => {
    if (q.kind === "read-fill") return q.text?.replace("（　）", q.answer);
    if (q.kind === "write-hanzi") return q.answer;
    if (q.kind === "write-order") return q.explain;
    return q.audio ?? q.text;
  }).filter((key): key is string => !!key);
  return [...new Set([...keys, ...previous])].slice(0, 400);
}

export function buildMockTest(level: number, words: Word[], src: MockSource, seed = Date.now(), recent: string[] = []): MockQ[] {
  const priority = new Map(recent.map((key, index) => [key, index]));
  const recency = (key: string) => priority.get(key) ?? Infinity;
  const olderFirst = (a: { zh: string }, b: { zh: string }) => recency(b.zh) - recency(a.zh) || 0;
  const r = rng(seed);
  const cfg = MOCK_CONFIG[level] ?? MOCK_CONFIG[1];
  const advanced = level === 7;
  const lvWords = words.filter((w) => advanced ? w.lv === 7 : w.lv <= level);
  const allowedChars = new Set<string>();
  for (const w of lvWords) for (const ch of w.hz) allowedChars.add(ch);
  const maxSentLen = level >= 7 ? 38 : level >= 5 ? 34 : level === 1 ? 14 : level === 2 ? 17 : 22;
  const maxOutOfLv = level === 1 ? 0 : level === 2 ? 1 : 99;
  const collectSents = (maxOut: number) => {
    const arr: Sent[] = [];
    const seenSent = new Set<string>();
    for (const w of lvWords) {
      for (const e of w.ex ?? []) {
        if (advanced && (e.zh.match(/\p{Script=Han}/gu)?.length ?? 0) < 10) continue;
        if (!e.vi || [...e.zh].length > maxSentLen || seenSent.has(e.zh)) continue;
        if (maxOut < 99) {
          const outOfLv = [...e.zh].filter((ch) => /\p{Script=Han}/u.test(ch) && !allowedChars.has(ch)).length;
          if (outOfLv > maxOut) continue;
        }
        seenSent.add(e.zh);
        arr.push({ fill: clozeText(e, w.hz, "（　）"), zh: e.zh, py: e.py, vi: e.vi, tk: e.tk, word: w });
      }
    }
    return arr;
  };
  let sents = collectSents(maxOutOfLv);
  if (sents.length < cfg.nghe + cfg.doc + cfg.viet) {
    sents = collectSents(level <= 2 ? 2 : 99);
  }
  // ưu tiên câu của đúng cấp
  const main = shuffle(sents.filter((s) => s.word.lv === level), r).concat(shuffle(sents.filter((s) => s.word.lv < level), r));
  if (recent.length) main.sort(olderFirst);
  const viPool = sents.map((s) => s.vi);
  const lvDialogues = src.dialogues.filter((d) => advanced ? d.level === 7 : d.level <= level);
  const activeDialogues = advanced || lvDialogues.length >= 2 ? lvDialogues : src.dialogues.filter((d) => d.level <= Math.max(level, 2));
  const lineFitsLevel = (zh: string) => {
    if (level > 2) return true;
    const out = [...zh].filter((ch) => /\p{Script=Han}/u.test(ch) && !allowedChars.has(ch)).length;
    return out <= (level === 1 ? 0 : 1);
  };
  const allPairs = activeDialogues.flatMap((d) => d.lines.slice(0, -1).map((l, i) => ({ q: l, a: d.lines[i + 1] })).filter((p) => p.q.role !== p.a.role));
  const strictPairs = allPairs.filter((p) => lineFitsLevel(p.q.zh) && lineFitsLevel(p.a.zh));
  const pairs = strictPairs.length >= 4 ? strictPairs : allPairs;
  const allReplies = activeDialogues.flatMap((d) => d.lines.map((l) => l.zh));
  const strictReplies = allReplies.filter(lineFitsLevel);
  const replyPool = strictReplies.length >= 6 ? strictReplies : allReplies;
  const matching = src.passages.filter((p) => advanced ? p.level === 7 : p.level <= level);
  const passages = advanced || matching.length ? matching : src.passages;
  const used = new Set<string>();
  let n = 0;
  const id = () => `m${n++}`;
  const takeSent = (pred: (s: Sent) => boolean = () => true) => {
    const s = main.find((x) => !used.has(x.zh) && pred(x));
    if (s) used.add(s.zh);
    return s;
  };

  const qs: MockQ[] = [];
  const takePair = (pool: typeof pairs) => {
    const idx = pool.findIndex((p) => !used.has(p.q.zh) && p.a.zh && p.a.zh !== p.q.zh);
    if (idx < 0) return undefined;
    const [p] = pool.splice(idx, 1);
    used.add(p.q.zh);
    return p;
  };
  // ---- NGHE ----
  const shuffledPairs = shuffle(pairs, r);
  if (recent.length) shuffledPairs.sort((a, b) => olderFirst(a.q, b.q));
  for (let i = 0; i < cfg.nghe; i++) {
    const kind = (["listen-meaning", "listen-tf", "listen-reply"] as const)[i % 3];
    if (kind === "listen-reply") {
      const p = takePair(shuffledPairs);
      if (p) {
        qs.push({ id: id(), section: "nghe", kind, audio: p.q.zh, answer: p.a.zh, options: shuffle([p.a.zh, ...pickDistinct(replyPool, p.a.zh, 3, r)], r), explain: `${p.q.zh} — ${p.q.vi} → ${p.a.zh} (${p.a.vi})` });
        continue;
      }
    }
    // Dành câu đã duyệt cho phần điền từ.
    const s = takeSent((x) => !x.fill) ?? takeSent();
    if (!s) break;
    if (kind === "listen-tf") {
      const truth = r() < 0.5;
      const shown = truth ? s.vi : pickDistinct(viPool, s.vi, 1, r)[0] ?? s.vi;
      qs.push({ id: id(), section: "nghe", kind, audio: s.zh, audioPy: s.py, text: shown, options: ["Đúng", "Sai"], answer: shown === s.vi ? "Đúng" : "Sai", explain: `${s.zh} — ${s.vi}` });
    } else {
      qs.push({ id: id(), section: "nghe", kind: "listen-meaning", audio: s.zh, audioPy: s.py, answer: s.vi, options: shuffle([s.vi, ...pickDistinct(viPool, s.vi, 3, r)], r), explain: s.zh });
    }
  }
  // ---- ĐỌC ----
  const hzPool = lvWords.map((w) => w.hz);
  const sets = shuffle(passages.filter(p => p.level === level && p.questions?.length === 2), r).sort(olderFirst);
  const pair = sets[0];
  const shuffledPassages = shuffle(passages.filter(p => !p.questions), r).sort(olderFirst);
  const allPassageVi = passages.map((x) => x.vi);
  for (let i = 0; i < cfg.doc; i++) {
    // Pair two consecutive inference questions. Move the displaced fill to slot 7.
    if (pair && (i === 2 || i === 3)) {
      const item = pair.questions![i - 2];
      qs.push({ id: id(), section: "doc", kind: "read-passage", text: pair.zh,
        prompt: item.prompt, options: shuffle(item.options, r), answer: item.options[0], explain: item.why });
      continue;
    }
    const kind = pair && i === 6 ? "read-fill" : level >= 3 ? (["read-fill", "read-reply", "read-passage", "read-fill"] as const)[i % 4] : (["read-fill", "read-reply"] as const)[i % 2];
    if (kind === "read-reply") {
      const p = takePair(shuffledPairs);
      if (p) {
        qs.push({ id: id(), section: "doc", kind, text: p.q.zh, answer: p.a.zh, options: shuffle([p.a.zh, ...pickDistinct(replyPool, p.a.zh, 3, r)], r), explain: `${p.q.vi} → ${p.a.vi}` });
        continue;
      }
    }
    if (kind === "read-passage") {
      const pi = shuffledPassages.findIndex((p) => !used.has(p.zh));
      if (pi >= 0) {
        const [p] = shuffledPassages.splice(pi, 1);
        const distractors = pickDistinct(allPassageVi, p.vi, 3, r);
        if (distractors.length >= 3) {
          used.add(p.zh);
          qs.push({ id: id(), section: "doc", kind, text: p.zh, answer: p.vi, options: shuffle([p.vi, ...distractors], r), explain: p.vi });
          continue;
        }
      }
    }
    const s = takeSent((x) => !!x.fill);
    if (!s) {
      // Kho ngoại tuyến cũ có thể chưa lưu vị trí từ. Giữ đủ câu bằng dạng đọc chọn nghĩa.
      const alt = takeSent();
      if (!alt) break;
      qs.push({ id: id(), section: "doc", kind: "read-passage", text: alt.zh, answer: alt.vi,
        options: shuffle([alt.vi, ...pickDistinct(viPool, alt.vi, 3, r)], r), explain: alt.vi });
      continue;
    }
    const sameLen = hzPool.filter((h) => [...h].length === [...s.word.hz].length);
    qs.push({ id: id(), section: "doc", kind: "read-fill", text: s.fill, answer: s.word.hz, answerPy: s.word.py, options: shuffle([s.word.hz, ...pickDistinct(sameLen.length > 6 ? sameLen : hzPool, s.word.hz, 3, r)], r), explain: `${s.zh} — ${s.vi}` });
  }
  // ---- VIẾT ----
  const isCleanOrderSent = (x: Sent) =>
    !!x.tk &&
    x.tk.length >= 3 &&
    x.tk.length <= 7 &&
    !/[“”"「」『』《》：:]/.test(x.zh) &&
    !/[？！?!].+[\u4e00-\u9fff]/.test(x.zh);
  for (let i = 0; i < cfg.viet; i++) {
    if (i % 2 === 0) {
      const s = takeSent(isCleanOrderSent) ?? takeSent((x) => !!x.tk && x.tk.length >= 3);
      if (s?.tk) {
        let t = shuffle(s.tk, r);
        for (let k = 0; k < 5 && t.join("") === s.tk.join(""); k++) t = shuffle(s.tk, r);
        qs.push({ id: id(), section: "viet", kind: "write-order", text: s.vi, tokens: t, answer: s.tk.join(""), answerPy: s.py, explain: s.zh });
        continue;
      }
    }
    const maxWordLen = level >= 5 ? 4 : 2;
    const w = shuffle(lvWords.filter((x) => [...x.hz].length <= maxWordLen && x.lv >= Math.max(1, level - 1)), r).sort((a, b) => recency(b.hz) - recency(a.hz) || 0).find((x) => !used.has(x.hz));
    if (!w) continue;
    used.add(w.hz);
    qs.push({ id: id(), section: "viet", kind: "write-hanzi", hint: w.py, text: w.vi[0] ?? w.en[0], answer: w.hz, explain: `${w.hz} (${w.py})` });
  }
  return qs;
}

/** chấm một câu (chấp nhận cả chữ Giản thể lẫn Phồn thể tương đương cho câu chữ Hán) */
export function isCorrect(q: MockQ, given: string | undefined): boolean {
  if (!given) return false;
  if (q.kind === "write-order") return matchesOrder(given, q.answer);
  const norm = (s: string) => s.replace(/[\s，。！？,.!?（）()　]/g, "");
  if (norm(given) === norm(q.answer)) return true;
  if (/\p{Script=Han}/u.test(q.answer) && /\p{Script=Han}/u.test(given)) {
    return equivHanzi(given, q.answer);
  }
  return false;
}

export interface MockScore { sections: Record<MockSection, { correct: number; total: number; score: number }>; total: number; max: number; percent: number; passed: boolean }

/** mỗi phần quy về thang 100; đạt khi tổng ≥ 60% */
export function scoreMock(qs: MockQ[], answers: Record<string, string>): MockScore {
  const sections = { nghe: { correct: 0, total: 0, score: 0 }, doc: { correct: 0, total: 0, score: 0 }, viet: { correct: 0, total: 0, score: 0 } };
  for (const q of qs) {
    const s = sections[q.section];
    s.total++;
    if (isCorrect(q, answers[q.id])) s.correct++;
  }
  let total = 0, max = 0;
  for (const s of Object.values(sections)) {
    if (!s.total) continue;
    s.score = Math.round((s.correct / s.total) * 100);
    total += s.score;
    max += 100;
  }
  const percent = max ? total / max : 0;
  return { sections, total, max, percent, passed: passedMock(percent) };
}
