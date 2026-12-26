import type { CharInfo, DictEntry } from "@/lib/types";
import { buildDictIndex, searchDictIndex, type DictIdx } from "@/lib/dictSearchCore";

let fullIdx: DictIdx | null = null;
let loadPromise: Promise<DictIdx> | null = null;

async function fetchFullDictOffThread(): Promise<DictEntry[]> {
  const res = await fetch("/data/dict.json");
  if (!res.ok) throw new Error("Không tải được /data/dict.json");
  // Brotli không có Content-Length -> dùng kích thước giải nén thực tế (~10.98 MB) để thanh tiến trình mượt đều
  const total = Number(res.headers.get("content-length")) || 10_980_000;
  if (!res.body) {
    self.postMessage({ type: "progress", pct: 100 });
    return res.json() as Promise<DictEntry[]>;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  let lastPct = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      const pct = Math.min(95, Math.max(5, Math.round((loaded / total) * 100)));
      if (pct !== lastPct) {
        lastPct = pct;
        self.postMessage({ type: "progress", pct });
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
  self.postMessage({ type: "progress", pct: 100 });
  return parsed;
}

async function ensureIndex(): Promise<DictIdx> {
  if (fullIdx) return fullIdx;
  if (!loadPromise) {
    loadPromise = Promise.all([
      fetchFullDictOffThread(),
      fetch("/data/chars.json")
        .then((r) => (r.ok ? (r.json() as Promise<Record<string, CharInfo>>) : undefined))
        .catch(() => undefined),
    ])
      .then(([entries, chars]) => {
        fullIdx = buildDictIndex(entries, chars);
        self.postMessage({ type: "ready" });
        return fullIdx;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

self.addEventListener("message", async (ev: MessageEvent<{ type: string; id: number; query: string; limit: number }>) => {
  const msg = ev.data;
  if (!msg || msg.type !== "search") return;
  try {
    const idx = await ensureIndex();
    const hits = searchDictIndex(idx, msg.query, msg.limit);
    self.postMessage({ type: "result", id: msg.id, hits });
  } catch (err) {
    self.postMessage({ type: "error", id: msg.id, message: err instanceof Error ? err.message : "dict_worker_error" });
  }
});
