"use client";
import type { CharInfo, DictEntry } from "@/lib/types";
import { loadChars, loadDictCore } from "@/lib/data";
import { numStringToMarks, stripTones, toNumeric } from "@/lib/pinyin";

export interface DictHit {
  simp: string;
  trad: string;
  py: string;
  pn: string;
  vi: string[];
  lv?: number;
  hv?: string;
}

export interface DictIdx {
  entries: DictEntry[];
  chars?: Record<string, CharInfo>;
  bySimp: Map<string, number[]>;
  pyKey: string[] | null;
  pyToneKey: string[] | null;
  viKey: string[] | null;
  hvKey: string[] | null;
  hvFoldKey: string[] | null;
}

let coreIdxPromise: Promise<DictIdx> | null = null;
let fullIdx: DictIdx | null = null;
let fullPromise: Promise<DictIdx> | null = null;
const progressListeners = new Set<(pct: number) => void>();
let lastPct = 0;

const VI_ONLY_DIACRITIC = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const PUNC_SPLIT_RE = /[\s/;,()[\].!?:"'“”‘’\-–—]+/;

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

export function buildDictIndex(entries: DictEntry[], chars?: Record<string, CharInfo>): DictIdx {
  const bySimp = new Map<string, number[]>();
  for (let i = 0; i < entries.length; i++) {
    const k = entries[i][0];
    const a = bySimp.get(k);
    if (a) a.push(i);
    else bySimp.set(k, [i]);
  }
  return { entries, chars, bySimp, pyKey: null, pyToneKey: null, viKey: null, hvKey: null, hvFoldKey: null };
}

function computeHanViet(simp: string, trad: string, chars?: Record<string, CharInfo>): string {
  if (!chars) return "";
  const sArr = [...simp];
  if (sArr.length > 6) return "";
  const tArr = trad ? [...trad] : sArr;
  const parts: string[] = [];
  for (let i = 0; i < sArr.length; i++) {
    const hv = chars[sArr[i]]?.hv || chars[tArr[i]]?.hv;
    if (!hv) return "";
    parts.push(hv.toLowerCase());
  }
  return parts.join(" ");
}

function ensureLatinKeys(idx: DictIdx) {
  if (!idx.pyKey || !idx.pyToneKey || !idx.viKey || !idx.hvKey || !idx.hvFoldKey) {
    const n = idx.entries.length;
    const pyKey = new Array<string>(n);
    const pyToneKey = new Array<string>(n);
    const viKey = new Array<string>(n);
    const hvKey = new Array<string>(n);
    const hvFoldKey = new Array<string>(n);
    for (let i = 0; i < n; i++) {
      const e = idx.entries[i];
      const rawPn = e[2].toLowerCase().replace(/u:/g, "v").replace(/ü/g, "v");
      pyToneKey[i] = rawPn.replace(/\s+/g, "").replace(/5/g, "");
      pyKey[i] = rawPn.replace(/[\s\d]/g, "");
      viKey[i] = e[3].toLowerCase();
      const hv = computeHanViet(e[0], e[1], idx.chars);
      hvKey[i] = hv;
      hvFoldKey[i] = hv ? fold(hv) : "";
    }
    idx.pyKey = pyKey;
    idx.pyToneKey = pyToneKey;
    idx.viKey = viKey;
    idx.hvKey = hvKey;
    idx.hvFoldKey = hvFoldKey;
  }
}

export function getCoreDictIndex(): Promise<DictIdx> {
  if (!coreIdxPromise) {
    coreIdxPromise = Promise.all([loadDictCore(), loadChars().catch(() => undefined)])
      .then(([entries, chars]) => buildDictIndex(entries, chars))
      .catch((e) => {
        coreIdxPromise = null;
        throw e;
      });
  }
  return coreIdxPromise;
}

async function fetchFullDict(): Promise<DictEntry[]> {
  const res = await fetch("/data/dict.json");
  if (!res.ok) throw new Error("Không tải được /data/dict.json");
  const total = Number(res.headers.get("content-length")) || 7_800_000;
  if (!res.body) {
    lastPct = 100;
    progressListeners.forEach((fn) => fn(100));
    return res.json();
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      const pct = Math.min(95, Math.max(5, Math.round((loaded / total) * 100)));
      if (pct !== lastPct) {
        lastPct = pct;
        progressListeners.forEach((fn) => fn(pct));
      }
    }
  }
  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  const parsed = JSON.parse(new TextDecoder().decode(merged)) as DictEntry[];
  lastPct = 100;
  progressListeners.forEach((fn) => fn(100));
  return parsed;
}

export async function getDictIndex(onProgress?: (pct: number) => void): Promise<DictIdx> {
  if (fullIdx) {
    onProgress?.(100);
    return fullIdx;
  }
  if (onProgress) {
    progressListeners.add(onProgress);
    if (lastPct > 0) onProgress(lastPct);
  }
  try {
    if (!fullPromise) {
      fullPromise = Promise.all([fetchFullDict(), loadChars().catch(() => undefined)])
        .then(([entries, chars]) => {
          fullIdx = buildDictIndex(entries, chars);
          return fullIdx;
        })
        .catch((e) => {
          fullPromise = null;
          throw e;
        });
    }
    return await fullPromise;
  } finally {
    if (onProgress) progressListeners.delete(onProgress);
  }
}

export function isFullDictReady(): boolean {
  return fullIdx !== null;
}

export function toHit(e: DictEntry, chars?: Record<string, CharInfo>): DictHit {
  const hv = computeHanViet(e[0], e[1], chars);
  return {
    simp: e[0],
    trad: e[1] || e[0],
    pn: e[2],
    py: numStringToMarks(e[2]),
    vi: e[3].split(" / "),
    lv: e[4],
    hv: hv || undefined,
  };
}

/** Tra chính xác theo chữ giản thể: ưu tiên dict-core (~30k từ thông dụng) để bài đọc không cần tải 8 MB */
export async function lookupExact(simp: string): Promise<DictHit[]> {
  try {
    const core = await getCoreDictIndex();
    const hits = core.bySimp.get(simp);
    if (hits?.length) return hits.map((i) => toHit(core.entries[i], core.chars));
  } catch {
    // fallback sang từ điển đầy đủ
  }
  const idx = await getDictIndex();
  return (idx.bySimp.get(simp) ?? []).map((i) => toHit(idx.entries[i], idx.chars));
}

function hskPriorityBonus(lv: number | undefined, pn: string): number {
  const properPenalty = /^[A-Z]/.test(pn) ? 1.8 : 0;
  if (!lv) return properPenalty;
  // Ưu tiên mạnh các từ vựng cốt lõi HSK 1 -> 6 để không bị chữ Hán cổ chèn lên trên
  const bonus = lv === 1 ? -3.2 : lv === 2 ? -2.7 : lv === 3 ? -2.3 : lv === 4 ? -1.9 : lv === 5 ? -1.5 : lv === 6 ? -1.1 : -0.6;
  return bonus + properPenalty;
}

const isLetter = (ch: string | undefined) => !!ch && /\p{L}/u.test(ch);

function hasWordBoundaryMatch(text: string, needle: string): { matched: boolean; pos: number } {
  let from = 0;
  while (from <= text.length - needle.length) {
    const idx = text.indexOf(needle, from);
    if (idx < 0) return { matched: false, pos: -1 };
    const before = idx > 0 ? text[idx - 1] : undefined;
    const after = idx + needle.length < text.length ? text[idx + needle.length] : undefined;
    if (!isLetter(before) && !isLetter(after)) return { matched: true, pos: idx };
    from = idx + 1;
  }
  return { matched: false, pos: -1 };
}

export function searchDictIndex(idx: DictIdx, rawQuery: string, limit = 60): DictHit[] {
  const query = rawQuery.trim();
  if (!query) return [];
  const out: { i: number; score: number }[] = [];

  if (/\p{Script=Han}/u.test(query)) {
    const hanSensePenalty = (e: DictEntry) => {
      let p = 0;
      if (/^\(?dùng trong\b/i.test(e[3]) || /^\(?biến thể\b/i.test(e[3])) p += 3.5;
      if (/^[A-Z]/.test(e[2].trim())) p += 1.8;
      return p;
    };
    const exact = idx.bySimp.get(query);
    const exactSet = new Set(exact ?? []);
    if (exact) {
      for (const i of exact) {
        const e = idx.entries[i];
        out.push({ i, score: hskPriorityBonus(e[4], e[2]) + hanSensePenalty(e) });
      }
    }
    for (let i = 0; i < idx.entries.length; i++) {
      if (exactSet.has(i)) continue;
      const e = idx.entries[i];
      const s = e[0];
      const t = e[1];
      const bonus = hskPriorityBonus(e[4], e[2]) + hanSensePenalty(e);
      if (t === query) out.push({ i, score: bonus });
      else if (s.startsWith(query)) out.push({ i, score: 2 + s.length / 10 + bonus * 0.5 });
      else if (s.includes(query) && out.length < 2000) out.push({ i, score: 4 + s.length / 10 + bonus * 0.5 });
    }
  } else {
    ensureLatinKeys(idx);
    const pyKey = idx.pyKey!;
    const pyToneKey = idx.pyToneKey!;
    const viKey = idx.viKey!;
    const hvKey = idx.hvKey!;
    const hvFoldKey = idx.hvFoldKey!;

    const viQ = query.toLowerCase().replace(/\s+/g, " ");
    const viFold = fold(viQ);
    const hasViOnlyChars = VI_ONLY_DIACRITIC.test(viQ);

    // Pinyin query: hỗ trợ cả không dấu (xuexi), có số thanh (ma3 / ni3 hao3) và có dấu thanh (mǎ / nǐ hǎo / xuéxí)
    const canBePinyin = !hasViOnlyChars && /^[a-zA-Züv\d\s'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(query);
    const numericFromMarks = canBePinyin ? toNumeric(query.toLowerCase()) : "";
    const hasExplicitTone =
      canBePinyin && (/[1-5]/.test(query) || /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(query));
    const pyToneQ = canBePinyin ? numericFromMarks.replace(/[\s']/g, "").replace(/5/g, "") : "";
    const pyPlainQ = canBePinyin
      ? stripTones(query)
          .toLowerCase()
          .replace(/u:/g, "v")
          .replace(/ü/g, "v")
          .replace(/[\s\d']/g, "")
      : "";

    for (let i = 0; i < idx.entries.length; i++) {
      const e = idx.entries[i];
      const bonus = hskPriorityBonus(e[4], e[2]);
      let best = Infinity;

      // 1. Khớp Pinyin (có thanh hoặc không dấu)
      if (canBePinyin && pyPlainQ.length > 0) {
        const pk = pyKey[i];
        const ptk = pyToneKey[i];
        if (hasExplicitTone) {
          if (ptk === pyToneQ) best = Math.min(best, 0.2 + e[0].length / 12 + bonus);
          else if (pk === pyPlainQ) best = Math.min(best, 3.8 + e[0].length / 12 + bonus);
          else if (pyToneQ.length >= 2 && ptk.startsWith(pyToneQ)) best = Math.min(best, 2.5 + ptk.length / 12 + bonus * 0.6);
        } else {
          if (pk === pyPlainQ) best = Math.min(best, 0.6 + e[0].length / 12 + bonus);
          else if (pyPlainQ.length >= 2 && pk.startsWith(pyPlainQ)) best = Math.min(best, 3.0 + pk.length / 12 + bonus * 0.5);
        }
      }

      // 2. Khớp âm Hán Việt (vd: "nhĩ hảo", "tiên sinh", "đại học", "tạ tạ")
      const hk = hvKey[i];
      if (hk) {
        if (hk === viQ) best = Math.min(best, 0.4 + e[0].length / 15 + bonus);
        else if (!hasViOnlyChars && viFold.includes(" ") && hvFoldKey[i] === viFold) {
          best = Math.min(best, 1.1 + e[0].length / 15 + bonus);
        } else if (viQ.length >= 4 && hasViOnlyChars && hk.startsWith(viQ + " ")) {
          best = Math.min(best, 2.4 + hk.length / 15 + bonus * 0.6);
        }
      }

      // 3. Khớp nghĩa Tiếng Việt (ưu tiên khớp trọn nghĩa chính -> khớp đúng ranh giới từ -> chuỗi con)
      const v = viKey[i];
      if (v.includes(viQ)) {
        const senses = v.split(" / ");
        let exactGloss = false;
        let firstSenseExact = false;
        for (let si = 0; si < senses.length; si++) {
          const cleanSense = senses[si].replace(/\s*\([^)]*\)/g, "").trim();
          const subGlosses = cleanSense.split(/[;,]/).map((g) => g.trim());
          if (cleanSense === viQ || subGlosses.includes(viQ)) {
            exactGloss = true;
            if (si === 0 && subGlosses[0] === viQ) firstSenseExact = true;
            break;
          }
        }
        if (exactGloss) {
          best = Math.min(best, (firstSenseExact ? 0.3 : 0.8) + e[0].length / 14 + bonus);
        } else {
          const wb = hasWordBoundaryMatch(v, viQ);
          if (wb.matched) {
            const tokenCount = v.split(PUNC_SPLIT_RE).length;
            best = Math.min(best, 2.5 + wb.pos / 60 + Math.min(1.5, tokenCount / 20) + e[0].length / 12 + bonus);
          } else if (viQ.length >= 4) {
            const pos = v.indexOf(viQ);
            best = Math.min(best, 6.0 + pos / 50 + e[0].length / 10 + bonus * 0.4);
          }
        }
      }

      if (best < Infinity) {
        if (/^\(?dùng trong /i.test(v)) best += 3.5;
        out.push({ i, score: best });
      }
    }
  }

  out.sort((a, b) => a.score - b.score || (idx.entries[a.i][4] ?? 99) - (idx.entries[b.i][4] ?? 99) || a.i - b.i);
  return out.slice(0, limit).map((x) => toHit(idx.entries[x.i], idx.chars));
}

/** Tra nhanh trên 30.000 từ thông dụng */
export async function searchCoreDict(q: string, limit = 60): Promise<DictHit[]> {
  const query = q.trim();
  if (!query) return [];
  const idx = await getCoreDictIndex();
  return searchDictIndex(idx, query, limit);
}

/** Tìm kiếm đầy đủ 122.000+ mục từ (chỉ tải & dựng chỉ mục khi thực sự gọi) */
export async function searchDict(q: string, limit = 60, onProgress?: (pct: number) => void): Promise<DictHit[]> {
  const query = q.trim();
  if (!query) return [];
  const idx = await getDictIndex(onProgress);
  return searchDictIndex(idx, query, limit);
}
