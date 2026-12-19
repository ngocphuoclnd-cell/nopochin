"use client";
import type { DictEntry } from "@/lib/types";
import { loadDictCore } from "@/lib/data";
import { numStringToMarks, stripTones } from "@/lib/pinyin";

export interface DictHit { simp: string; trad: string; py: string; pn: string; vi: string[]; lv?: number }

interface DictIdx {
  entries: DictEntry[];
  bySimp: Map<string, number[]>;
  pyKey: string[] | null;
  viKey: string[] | null;
}

let coreIdxPromise: Promise<DictIdx> | null = null;
let fullIdx: DictIdx | null = null;
let fullPromise: Promise<DictIdx> | null = null;
const progressListeners = new Set<(pct: number) => void>();
let lastPct = 0;

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

function makeIdx(entries: DictEntry[]): DictIdx {
  const bySimp = new Map<string, number[]>();
  for (let i = 0; i < entries.length; i++) {
    const k = entries[i][0];
    const a = bySimp.get(k);
    if (a) a.push(i);
    else bySimp.set(k, [i]);
  }
  // pyKey & viKey chỉ dựng lười khi người dùng thực sự tra bằng chữ Latin/tiếng Việt
  return { entries, bySimp, pyKey: null, viKey: null };
}

function ensureLatinKeys(idx: DictIdx) {
  if (!idx.pyKey || !idx.viKey) {
    const n = idx.entries.length;
    const pyKey = new Array<string>(n);
    const viKey = new Array<string>(n);
    for (let i = 0; i < n; i++) {
      const e = idx.entries[i];
      pyKey[i] = e[2].toLowerCase().replace(/u:/g, "v").replace(/[\s\d]/g, "");
      viKey[i] = e[3].toLowerCase();
    }
    idx.pyKey = pyKey;
    idx.viKey = viKey;
  }
}

export function getCoreDictIndex(): Promise<DictIdx> {
  if (!coreIdxPromise) {
    coreIdxPromise = loadDictCore()
      .then(makeIdx)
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
      fullPromise = fetchFullDict()
        .then((entries) => {
          fullIdx = makeIdx(entries);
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

export function toHit(e: DictEntry): DictHit {
  return { simp: e[0], trad: e[1] || e[0], pn: e[2], py: numStringToMarks(e[2]), vi: e[3].split(" / "), lv: e[4] };
}

/** Tra chính xác theo chữ giản thể: ưu tiên dict-core (~30k từ thông dụng) để bài đọc không cần tải 8 MB */
export async function lookupExact(simp: string): Promise<DictHit[]> {
  try {
    const core = await getCoreDictIndex();
    const hits = core.bySimp.get(simp);
    if (hits?.length) return hits.map((i) => toHit(core.entries[i]));
  } catch {
    // fallback sang từ điển đầy đủ
  }
  const idx = await getDictIndex();
  return (idx.bySimp.get(simp) ?? []).map((i) => toHit(idx.entries[i]));
}

function searchInIdx(idx: DictIdx, query: string, limit: number): DictHit[] {
  const out: { i: number; score: number }[] = [];
  if (/\p{Script=Han}/u.test(query)) {
    const exact = idx.bySimp.get(query);
    const exactSet = new Set(exact ?? []);
    if (exact) for (const i of exact) out.push({ i, score: 0 });
    for (let i = 0; i < idx.entries.length; i++) {
      if (exactSet.has(i)) continue;
      const s = idx.entries[i][0], t = idx.entries[i][1];
      if (t === query) out.push({ i, score: 0 });
      else if (s.startsWith(query)) out.push({ i, score: 1 + s.length / 10 });
      else if (s.includes(query) && out.length < 2000) out.push({ i, score: 3 + s.length / 10 });
    }
  } else {
    ensureLatinKeys(idx);
    const pyKey = idx.pyKey!;
    const viKey = idx.viKey!;
    const isPinyin = /^[a-zA-Züv\d\s'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(query);
    const pyQ = stripTones(query).toLowerCase().replace(/ü/g, "v").replace(/[\s\d']/g, "");
    const viQ = query.toLowerCase();
    const viFold = fold(query);
    const hasViDiacritics = viQ !== viFold;
    for (let i = 0; i < idx.entries.length; i++) {
      if (isPinyin && !hasViDiacritics) {
        const k = pyKey[i];
        if (k === pyQ) { out.push({ i, score: idx.entries[i][0].length / 10 }); continue; }
        if (pyQ.length >= 2 && k.startsWith(pyQ)) { out.push({ i, score: 2 + k.length / 10 }); continue; }
      }
      const v = viKey[i];
      const pos = v.indexOf(viQ);
      if (pos >= 0) {
        const whole = v.split(" / ").some((m) => m === viQ || m.startsWith(viQ + ";") || m.startsWith(viQ + ","));
        out.push({ i, score: (whole ? 1 : 4) + pos / 50 + idx.entries[i][0].length / 5 });
      }
    }
  }
  out.sort((a, b) => a.score - b.score || (idx.entries[b.i][4] ? 1 : 0) - (idx.entries[a.i][4] ? 1 : 0) || a.i - b.i);
  return out.slice(0, limit).map((x) => toHit(idx.entries[x.i]));
}

/** Tra nhanh trên 30.000 từ thông dụng */
export async function searchCoreDict(q: string, limit = 60): Promise<DictHit[]> {
  const query = q.trim();
  if (!query) return [];
  const idx = await getCoreDictIndex();
  return searchInIdx(idx, query, limit);
}

/** Tìm kiếm đầy đủ 122.000+ mục từ (chỉ tải & dựng chỉ mục khi thực sự gọi) */
export async function searchDict(q: string, limit = 60, onProgress?: (pct: number) => void): Promise<DictHit[]> {
  const query = q.trim();
  if (!query) return [];
  const idx = await getDictIndex(onProgress);
  return searchInIdx(idx, query, limit);
}
