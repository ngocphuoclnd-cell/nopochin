// Bộ máy Phòng Đọc Mở ("Đọc mọi thứ"): tự tách từ tiếng Trung bất kỳ trên trình duyệt,
// gắn Pinyin ngữ cảnh, Hán Việt, nghĩa tiếng Việt và đo độ phủ HSK 1–9 so với kho FSRS cá nhân.
import type { CharInfo } from "@/lib/types";
import type { DictIdx } from "@/lib/dictSearchCore";
import { toHit } from "@/lib/dictSearchCore";
import { toSimplified } from "@/lib/trad";
import type { Token } from "@/components/reader/Reader";

export interface ImmersionParagraph {
  zh: string;
  tokens: Token[];
}

export interface TextProfile {
  charCount: number;
  uniqueWords: number;
  knownWords: number;
  knownPct: number;
  estimatedLevel: number; // 1..7 (7 = HSK 7–9+)
  byBand: { hsk13: number; hsk46: number; hsk79: number; extra: number };
}

export interface SavedImmersionText {
  id: string;
  title: string;
  text: string;
  savedAt: string;
}

export const IMMERSION_STORAGE_KEY = "nopochin-immersion-texts";
const isHan = (c: string) => /\p{Script=Han}/u.test(c);

export type PinyinArrayFn = (text: string, opts: { type: "array"; nonZh: "consecutive" }) => string[];

function pickBestHit(idx: DictIdx, word: string) {
  const exact = idx.bySimp.get(word) ?? idx.bySimp.get(toSimplified(word));
  if (!exact?.length) return null;
  // Ưu tiên từ thường (không viết hoa tên riêng) có cấp HSK thấp nhất
  let best = idx.entries[exact[0]];
  let bestScore = (best[4] ?? 99) + (/^[A-Z]/.test(best[2]) ? 20 : 0);
  for (let i = 1; i < exact.length; i++) {
    const e = idx.entries[exact[i]];
    const sc = (e[4] ?? 99) + (/^[A-Z]/.test(e[2]) ? 20 : 0);
    if (sc < bestScore) {
      best = e;
      bestScore = sc;
    }
  }
  return toHit(best, idx.chars);
}

/** Tách đoạn văn tiếng Trung bất kỳ thành danh sách token có Pinyin, Hán Việt, nghĩa Việt và cấp HSK */
export function segmentCustomParagraph(
  rawZh: string,
  idx: DictIdx,
  chars?: Record<string, CharInfo>,
  pinyinFn?: PinyinArrayFn,
): ImmersionParagraph {
  const zh = rawZh.trim();
  const cs = [...zh];
  const charPy: string[] = new Array(cs.length).fill("");
  if (pinyinFn) {
    const arr = pinyinFn(zh, { type: "array", nonZh: "consecutive" });
    let pi = 0;
    for (let i = 0; i < cs.length; i++) {
      if (isHan(cs[i])) {
        charPy[i] = arr[pi++] ?? "";
      } else {
        if (i === 0 || isHan(cs[i - 1])) pi++;
      }
    }
  }

  const tokens: Token[] = [];
  let i = 0;
  while (i < cs.length) {
    if (!isHan(cs[i])) {
      let j = i;
      while (j < cs.length && !isHan(cs[j])) j++;
      tokens.push({ t: cs.slice(i, j).join("") });
      i = j;
      continue;
    }

    // Maximum Forward Matching tối đa 5 chữ Hán trong dict-core (30.000 mục)
    let matchedLen = 1;
    let hit = null as ReturnType<typeof pickBestHit>;
    const maxTry = Math.min(5, cs.length - i);
    for (let len = maxTry; len >= 1; len--) {
      if (!isHan(cs[i + len - 1])) continue;
      const seg = cs.slice(i, i + len).join("");
      if (![...seg].every(isHan)) continue;
      const cand = pickBestHit(idx, seg);
      if (cand) {
        matchedLen = len;
        hit = cand;
        break;
      }
    }

    const w = cs.slice(i, i + matchedLen).join("");
    const ctxPy = charPy.slice(i, i + matchedLen).filter(Boolean).join(" ");
    const py = ctxPy || hit?.py || "";
    const hv =
      hit?.hv ||
      [...w]
        .map((c) => chars?.[c]?.hv || chars?.[toSimplified(c)]?.hv || "")
        .filter(Boolean)
        .join(" ") ||
      undefined;
    const vi =
      hit?.vi?.slice(0, 2).join("; ") ||
      (matchedLen === 1 ? chars?.[w]?.nv || chars?.[toSimplified(w)]?.nv : undefined);

    tokens.push({
      t: w,
      py: py || undefined,
      vi,
      lv: hit?.lv,
      hv,
    });
    i += matchedLen;
  }

  return { zh, tokens };
}

export function segmentCustomText(
  rawText: string,
  idx: DictIdx,
  chars?: Record<string, CharInfo>,
  pinyinFn?: PinyinArrayFn,
): ImmersionParagraph[] {
  return rawText
    .slice(0, 5000)
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => segmentCustomParagraph(line, idx, chars, pinyinFn));
}

/** Phân tích độ khó HSK 1–9 và tỷ lệ % từ vựng người học đã biết */
export function analyzeTextProfile(
  paragraphs: ImmersionParagraph[],
  knownHanziSet: Set<string>,
): TextProfile {
  let charCount = 0;
  const seen = new Map<string, number | undefined>();

  for (const p of paragraphs) {
    for (const tk of p.tokens) {
      if (!tk.py) continue;
      charCount += [...tk.t].filter(isHan).length;
      const simp = toSimplified(tk.t);
      if (!seen.has(simp)) seen.set(simp, tk.lv);
    }
  }

  const byBand = { hsk13: 0, hsk46: 0, hsk79: 0, extra: 0 };
  let knownWords = 0;
  for (const [word, lv] of seen) {
    if (knownHanziSet.has(word)) knownWords++;
    if (lv !== undefined && lv <= 3) byBand.hsk13++;
    else if (lv !== undefined && lv <= 6) byBand.hsk46++;
    else if (lv === 7) byBand.hsk79++;
    else byBand.extra++;
  }

  const uniqueWords = seen.size;
  const knownPct = uniqueWords ? Math.round((knownWords / uniqueWords) * 100) : 0;

  // Ước lượng cấp độ văn bản dựa trên tỷ trọng từ trung - cao cấp
  const highShare = uniqueWords ? (byBand.hsk79 + byBand.extra) / uniqueWords : 0;
  const midShare = uniqueWords ? (byBand.hsk46 + byBand.hsk79 + byBand.extra) / uniqueWords : 0;
  let estimatedLevel = 2;
  if (highShare >= 0.22) estimatedLevel = 7;
  else if (highShare >= 0.14 || midShare >= 0.55) estimatedLevel = 6;
  else if (midShare >= 0.42) estimatedLevel = 5;
  else if (midShare >= 0.28) estimatedLevel = 4;
  else if (midShare >= 0.14) estimatedLevel = 3;

  return { charCount, uniqueWords, knownWords, knownPct, estimatedLevel, byBand };
}

export const IMMERSION_SAMPLES: { id: string; title: string; tag: string; text: string }[] = [
  {
    id: "ai-work",
    title: "Bản tin Công nghệ: AI tái định hình việc làm",
    tag: "HSK 6–9 · Báo chí",
    text: "近年来，生成式人工智能的迅猛发展深刻重塑了全球就业市场。诚然，部分重复性岗位正面临自动化替代的压力；然而，由此催生的新兴职业同样层出不穷。\n归根结底，能够在人工智能时代立于不败之地的，莫过于具备跨学科视野与批判性思维的复合型人才。",
  },
  {
    id: "trade-email",
    title: "Email Thương mại: Chốt tiến độ giao hàng & công nợ",
    tag: "HSK 4–6 · Công sở",
    text: "林经理您好：\n感谢贵公司长期以来对我司的信任与支持。鉴于近期港口清关周期有所延长，我们建议将第三批货物的发运时间提前三天，以免影响贵方月底的销售计划。\n如无异议，请于本周五前书面确认，我们将立即安排排产与订舱。祝商祺！",
  },
  {
    id: "essay-life",
    title: "Tản văn hiện đại: Nhịp sống chậm giữa đô thị",
    tag: "HSK 5–6 · Tản văn",
    text: "现代都市的节奏总是令人目不暇接，每个人都在匆忙追赶下一个目标。偶尔停下脚步，在街角的小茶馆里泡一壶热茶，静静凝视窗外熙熙攘攘的人群，未尝不是一种难得的松弛。\n生活不只是效率与数字的堆砌，更在于感受每一个平凡瞬间里细微的温暖。",
  },
  {
    id: "daily-story",
    title: "Nhật ký giao tiếp: Cuối tuần đi chợ & nấu ăn",
    tag: "HSK 2–3 · Đời sống",
    text: "今天是星期六，天气非常舒服。早上八点半，我和朋友一起去附近的超市买菜。\n我们先买了新鲜的鸡蛋、西红柿和青菜，又去水果店挑了两斤苹果。中午回家自己做饭，虽然有点儿累，但是大家吃得都很开心！",
  },
];

export function loadSavedImmersionTexts(): SavedImmersionText[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(IMMERSION_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, 15) : [];
  } catch {
    return [];
  }
}

export function saveImmersionText(title: string, text: string): SavedImmersionText[] {
  const list = loadSavedImmersionTexts();
  const entry: SavedImmersionText = {
    id: `txt-${Date.now()}`,
    title: title.trim() || text.trim().slice(0, 24) + "…",
    text: text.trim().slice(0, 5000),
    savedAt: new Date().toISOString(),
  };
  const next = [entry, ...list.filter((x) => x.text !== entry.text)].slice(0, 15);
  try {
    window.localStorage.setItem(IMMERSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error
  }
  return next;
}

export function deleteImmersionText(id: string): SavedImmersionText[] {
  const next = loadSavedImmersionTexts().filter((x) => x.id !== id);
  try {
    window.localStorage.setItem(IMMERSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
