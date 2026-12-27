import { matchesOrder } from "./sentenceOrder";
import { clozeText } from "./cloze";
import type { Word } from "@/lib/types";
import { stripTones, tonesOf, toNumeric } from "@/lib/pinyin";

export type QType = "zh2vi" | "vi2zh" | "audio2zh" | "pinyin" | "tone" | "cloze" | "dictation" | "order" | "typing";

export interface Question {
  id: string;
  type: QType;
  word: Word;
  options?: string[];     // với dạng trắc nghiệm
  candidates?: string[];  // với dạng gõ bộ gõ IME: chữ đúng + chữ đồng âm/gần âm dễ nhầm
  pool?: Word[];          // kho từ để hiển thị Phồn thể / giải nghĩa đáp án nhiễu & bộ gõ IME
  answer: string;         // đáp án đúng (với trắc nghiệm = 1 phần tử options)
  prompt?: string;        // câu ví dụ đã che (cloze) / pinyin không dấu (tone) / nghĩa tiếng Việt (order)
  sentencePy?: string[];
  tokenPy?: string[][];
  fullZh?: string;        // câu gốc đầy đủ trước khi che (giữ nguyên âm chữ đa âm & biến điệu cho Ruby Pinyin)
  tokens?: string[];      // dạng sắp xếp câu: các từ đã xáo trộn
}

export const QTYPE_LABEL: Record<QType, string> = {
  zh2vi: "Chọn nghĩa đúng",
  vi2zh: "Chọn chữ Hán đúng",
  audio2zh: "Nghe và chọn từ",
  pinyin: "Gõ pinyin có thanh điệu",
  tone: "Chọn thanh điệu đúng",
  cloze: "Điền từ vào câu",
  dictation: "Nghe và viết lại",
  order: "Sắp xếp thành câu đúng",
  typing: "Gõ Pinyin & chọn đúng chữ Hán",
};

/** Chuẩn hóa Pinyin sang chuỗi gõ bàn phím IME không dấu (ü / u: -> v, bỏ số thanh và khoảng trắng) */
export function plainImePinyin(py: string): string {
  const s = py
    .toLowerCase()
    .replace(/u:/g, "v")
    .replace(/[üǖǘǚǜ]/g, "v");
  return stripTones(s).replace(/[^a-z]/g, "");
}

/** Dựng danh sách 5 ứng viên chữ Hán đồng âm hoặc gần âm dễ nhầm nhất cho thanh bộ gõ IME */
export function buildImeCandidates(word: Word, pool: Word[], count = 5): string[] {
  const targetPlain = plainImePinyin(word.py);
  const targetSyllables = stripTones(word.py.toLowerCase()).trim().split(/\s+/).filter(Boolean);
  const targetLen = [...word.hz].length;
  const scored: { hz: string; score: number }[] = [];
  const seen = new Set<string>([word.hz]);

  for (const w of pool) {
    if (!w.hz || seen.has(w.hz)) continue;
    seen.add(w.hz);
    const wp = plainImePinyin(w.py);
    const ws = stripTones(w.py.toLowerCase()).trim().split(/\s+/).filter(Boolean);
    const len = [...w.hz].length;
    let sc = 0;
    if (wp === targetPlain) sc += 100; // đồng âm hoàn toàn (vd: 在/再, 做/坐/座, 他/她/它)
    else {
      if (ws.length === targetSyllables.length) sc += 25;
      if (ws[0] && ws[0] === targetSyllables[0]) sc += 35;
      if (ws.length > 1 && ws[ws.length - 1] === targetSyllables[targetSyllables.length - 1]) sc += 30;
    }
    if (len === targetLen) sc += 20;
    if ([...w.hz].some((c) => word.hz.includes(c))) sc += 25;
    if (sc > 0) scored.push({ hz: w.hz, score: sc + Math.random() * 5 });
  }
  scored.sort((a, b) => b.score - a.score);
  const distractors = scored.slice(0, Math.max(0, count - 1)).map((x) => x.hz);
  return shuffle([word.hz, ...distractors]);
}

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const meaningOf = (w: Word) => {
  const raw = w.vi[0] ?? w.en[0] ?? "";
  const cleaned = raw
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s*\([^)]*$/, "")
    .split(/;\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join("; ");
  return cleaned || raw;
};

function pickDistractors(word: Word, pool: Word[], key: (w: Word) => string, n = 3): string[] {
  const target = key(word);
  const seen = new Set([target]);
  const out: string[] = [];
  // ưu tiên từ cùng số chữ để khó hơn
  const sameLen = shuffle(pool.filter((w) => [...w.hz].length === [...word.hz].length));
  const others = shuffle(pool);
  for (const w of [...sameLen, ...others]) {
    const k = key(w);
    if (!k || seen.has(k) || w.hz === word.hz) continue;
    seen.add(k);
    out.push(k);
    if (out.length >= n) break;
  }
  return out;
}

const toneKey = (py: string) => tonesOf(py).join("-");

function toneOptions(word: Word): string[] {
  const targetTones = tonesOf(word.py);
  const correct = targetTones.join("-");
  const n = targetTones.length;
  const hasNeutral = targetTones.includes(5);
  const set = new Set([correct]);
  let guard = 0;
  while (set.size < 4 && guard++ < 50) {
    const t = Array.from({ length: n }, (_, idx) => {
      if (hasNeutral && idx > 0 && Math.random() < 0.35) return 5;
      if (hasNeutral && n === 1 && Math.random() < 0.35) return 5;
      return 1 + Math.floor(Math.random() * 4);
    });
    set.add(t.join("-"));
  }
  return shuffle([...set]);
}

export function buildQuestion(word: Word, type: QType, pool: Word[], idx: number): Question {
  const id = `${word.id}-${type}-${idx}`;
  switch (type) {
    case "zh2vi": {
      const answer = meaningOf(word);
      return { id, type, word, answer, options: shuffle([answer, ...pickDistractors(word, pool, meaningOf)]) };
    }
    case "vi2zh":
    case "audio2zh": {
      const answer = word.hz;
      const cue = type === "audio2zh"
        ? (w: Word) => toNumeric(w.py.normalize("NFC").toLowerCase()).replace(/5/g, "")
        : meaningOf;
      const target = cue(word);
      const choices = pickDistractors(word, pool, w => cue(w) === target ? "" : w.hz);
      if (choices.length < 3) return buildQuestion(word, "zh2vi", pool, idx);
      return { id, type, word, answer, options: shuffle([answer, ...choices]), pool };
    }
    case "cloze": {
      const blank = "＿".repeat(Math.max(1, [...word.hz].length));
      const ex = word.ex?.find((e) => clozeText(e, word.hz, blank));
      if (!ex) return buildQuestion(word, "vi2zh", pool, idx);
      const answer = word.hz;
      return {
        id,
        type,
        word,
        answer,
        prompt: clozeText(ex, word.hz, blank),
        fullZh: ex.zh,
        sentencePy: exampleReading(ex.zh, ex.py),
        options: shuffle([answer, ...pickDistractors(word, pool, (w) => w.hz)]),
        pool,
      };
    }
    case "tone":
      return { id, type, word, answer: toneKey(word.py), prompt: stripTones(word.py), options: toneOptions(word) };
    case "pinyin":
      return { id, type, word, answer: word.py };
    case "dictation":
      return { id, type, word, answer: word.py, pool };
    case "order": {
      const ex = word.ex?.find((e) => e.tk && e.tk.length >= 3);
      if (!ex?.tk) return buildQuestion(word, "zh2vi", pool, idx);
      return orderQuestion(id, word, ex.tk, ex.vi ?? ex.en ?? "", exampleReading(ex.zh, ex.py));
    }
    case "typing": {
      return {
        id,
        type,
        word,
        answer: word.hz,
        prompt: meaningOf(word),
        candidates: buildImeCandidates(word, pool, 5),
        pool,
      };
    }
  }
}

function exampleReading(zh: string, py: string) {
  const syllables = py?.split(/\s+/);
  const chars = [...zh];
  if (!syllables || syllables.length !== chars.length) return;
  return syllables.filter((_, i) => /\p{Script=Han}/u.test(chars[i]));
}

/** Câu sắp xếp: xáo trộn token, đảm bảo khác thứ tự gốc */
export function orderQuestion(id: string, word: Word, tokens: string[], meaning: string, sentencePy?: string[]): Question {
  let shuffled = shuffle(tokens);
  for (let i = 0; i < 5 && shuffled.join("") === tokens.join(""); i++) shuffled = shuffle(tokens);
  const q: Question = { id, type: "order", word, answer: tokens.join(""), tokens: shuffled, prompt: meaning };
  if (sentencePy && sentencePy.length === [...q.answer].length) {
    let offset = 0;
    const readings = tokens.map(t => {
      const start = offset;
      offset += [...t].length;
      return sentencePy.slice(start, offset);
    });
    const remaining = tokens.map((token, i) => ({ token, py: readings[i] }));
    q.tokenPy = shuffled.map(t => remaining.splice(remaining.findIndex(r => r.token === t), 1)[0].py);
    q.sentencePy = sentencePy;
  }
  return q;
}

/** kiểm tra câu sắp xếp (bỏ dấu câu, khoảng trắng) */
export function checkOrder(built: string[], answer: string): boolean {
  return matchesOrder(built.join(""), answer);
}

/** Tạo bài tập cho 1 bài học: mỗi từ 1–2 câu, đa dạng dạng câu hỏi */
export function buildLessonQuiz(words: Word[], pool: Word[], count = 15): Question[] {
  const fullPool = pool.length >= 8 ? pool : [...pool, ...words];
  const plan: [Word, QType][] = [];
  const mainTypes: QType[] = ["zh2vi", "vi2zh", "audio2zh", "pinyin"];
  shuffle(words).forEach((w, i) => plan.push([w, mainTypes[i % mainTypes.length]]));
  const extra: QType[] = ["typing", "cloze", "order", "tone", "typing", "zh2vi", "audio2zh", "pinyin", "vi2zh"];
  let k = 0;
  const extras = shuffle(words);
  const canFill = (w: Word) => !!w.ex?.some(e => clozeText(e, w.hz, "＿"));
  // Preserve the word reserved for sentence ordering, even when it is also a cloze candidate.
  const eligible = extras.findIndex((w, i) => i !== 2 && canFill(w));
  // Swap into the cloze slot instead of dropping the type or duplicating a word.
  if (eligible >= 0 && extras.length > 1 && !canFill(extras[1]) && count >= plan.length + 2) {
    [extras[1], extras[eligible]] = [extras[eligible], extras[1]];
  }
  for (const w of extras) {
    if (plan.length >= count) break;
    let t = extra[k++ % extra.length];
    if (t === "cloze" && !w.ex?.some((e) => clozeText(e, w.hz, "＿"))) t = "tone";
    if (t === "order" && !w.ex?.some((e) => e.tk)) t = "zh2vi";
    if (t === "tone" && tonesOf(w.py).length > 3) t = "zh2vi";
    plan.push([w, t]);
  }
  return shuffle(plan).map(([w, t], i) => buildQuestion(w, t, fullPool, i));
}

/** Nghe viết: nghe phát âm, gõ pinyin hoặc chữ Hán (truyền kho từ các bài lân cận để bộ gõ IME không lộ đáp án sau 1 phím) */
export function buildDictation(words: Word[], pool: Word[] = []): Question[] {
  const dictPool = pool.length >= words.length ? pool : words;
  return shuffle(words).map((w, i) => buildQuestion(w, "dictation", dictPool, i));
}

/** Kiểm tra định kỳ theo chặng: n câu tổng hợp nhiều dạng, ưu tiên phủ đều các bài */
export function buildChapterTest(words: Word[], n = 20): Question[] {
  const types: QType[] = ["zh2vi", "typing", "audio2zh", "pinyin", "order", "cloze", "tone", "vi2zh"];
  return shuffle(words).slice(0, n).map((w, i) => {
    let t = types[i % types.length];
    if (t === "order" && !w.ex?.some((e) => e.tk)) t = "audio2zh";
    if (t === "cloze" && !w.ex?.some((e) => clozeText(e, w.hz, "＿"))) t = "vi2zh";
    if (t === "tone" && tonesOf(w.py).length > 3) t = "zh2vi";
    return buildQuestion(w, t, words, i);
  });
}

/** Thi vượt cấp: n câu trắc nghiệm ngẫu nhiên trong cả cấp */
export function buildPlacement(all: Word[], n = 30): Question[] {
  const sample = shuffle(all).slice(0, n);
  const types: QType[] = ["zh2vi", "vi2zh", "audio2zh", "zh2vi", "tone"];
  return sample.map((w, i) => buildQuestion(w, tonesOf(w.py).length > 3 && types[i % 5] === "tone" ? "zh2vi" : types[i % types.length], all, i));
}
