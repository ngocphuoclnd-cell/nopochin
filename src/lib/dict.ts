"use client";
import type { DictEntry } from "@/lib/types";
import { loadChars, loadDictCore } from "@/lib/data";
import { buildDictIndex, searchDictIndex, toHit, type DictHit, type DictIdx } from "@/lib/dictSearchCore";

export { buildDictIndex, searchDictIndex, toHit, type DictHit, type DictIdx };

let coreIdxPromise: Promise<DictIdx> | null = null;
let fullIdx: DictIdx | null = null;
let fullPromise: Promise<DictIdx> | null = null;
const progressListeners = new Set<(pct: number) => void>();
let lastPct = 0;

// Web Worker chạy nền để nạp & tìm kiếm 122.452 mục từ điển không khóa luồng UI chính
let dictWorker: Worker | null = null;
let workerDisabled = false;
let workerReady = false;
let workerReqSeq = 0;
const pendingWorkerReqs = new Map<number, { resolve: (hits: DictHit[]) => void; reject: (err: Error) => void }>();

function getDictWorker(): Worker | null {
  if (workerDisabled || typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (!dictWorker) {
    try {
      const w = new Worker(new URL("./dict.worker.ts", import.meta.url));
      w.addEventListener("message", (ev: MessageEvent) => {
        const d = ev.data as { type?: string; pct?: number; id?: number; hits?: DictHit[]; message?: string };
        if (!d) return;
        if (d.type === "progress" && typeof d.pct === "number") {
          lastPct = d.pct;
          progressListeners.forEach((fn) => fn(d.pct!));
        } else if (d.type === "ready") {
          workerReady = true;
          lastPct = 100;
          progressListeners.forEach((fn) => fn(100));
        } else if (d.type === "result" && typeof d.id === "number") {
          const req = pendingWorkerReqs.get(d.id);
          if (req) {
            pendingWorkerReqs.delete(d.id);
            req.resolve(d.hits ?? []);
          }
        } else if (d.type === "error" && typeof d.id === "number") {
          const req = pendingWorkerReqs.get(d.id);
          if (req) {
            pendingWorkerReqs.delete(d.id);
            req.reject(new Error(d.message || "dict_worker_error"));
          }
        }
      });
      w.addEventListener("error", () => {
        workerDisabled = true;
        dictWorker = null;
        for (const [id, req] of pendingWorkerReqs) {
          pendingWorkerReqs.delete(id);
          req.reject(new Error("worker_crashed"));
        }
      });
      dictWorker = w;
    } catch {
      workerDisabled = true;
      return null;
    }
  }
  return dictWorker;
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
  const total = Number(res.headers.get("content-length")) || 10_980_000;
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
  return workerReady || fullIdx !== null;
}

/** Tra chính xác theo chữ giản thể: ưu tiên dict-core (~30k từ thông dụng) để bài đọc không cần tải 10 MB */
export async function lookupExact(simp: string): Promise<DictHit[]> {
  try {
    const core = await getCoreDictIndex();
    const hits = core.bySimp.get(simp);
    if (hits?.length) return hits.map((i) => toHit(core.entries[i], core.chars));
  } catch {
    // fallback sang từ điển đầy đủ
  }
  const hits = await searchDict(simp, 12);
  const exact = hits.filter((h) => h.simp === simp);
  if (exact.length) return exact;
  const idx = await getDictIndex();
  return (idx.bySimp.get(simp) ?? []).map((i) => toHit(idx.entries[i], idx.chars));
}

/** Tra nhanh trên 30.000 từ thông dụng */
export async function searchCoreDict(q: string, limit = 60): Promise<DictHit[]> {
  const query = q.trim();
  if (!query) return [];
  const idx = await getCoreDictIndex();
  return searchDictIndex(idx, query, limit);
}

/** Tìm kiếm đầy đủ 122.000+ mục từ (chạy trong Web Worker ngoài luồng UI chính) */
export async function searchDict(q: string, limit = 60, onProgress?: (pct: number) => void): Promise<DictHit[]> {
  const query = q.trim();
  if (!query) return [];
  const worker = getDictWorker();
  if (worker) {
    if (onProgress) {
      progressListeners.add(onProgress);
      if (lastPct > 0) onProgress(lastPct);
    }
    try {
      const id = ++workerReqSeq;
      return await new Promise<DictHit[]>((resolve, reject) => {
        pendingWorkerReqs.set(id, { resolve, reject });
        worker.postMessage({ type: "search", id, query, limit });
      });
    } catch {
      // fallback về luồng chính nếu worker bị chặn hoặc lỗi tải
    } finally {
      if (onProgress) progressListeners.delete(onProgress);
    }
  }
  const idx = await getDictIndex(onProgress);
  return searchDictIndex(idx, query, limit);
}
