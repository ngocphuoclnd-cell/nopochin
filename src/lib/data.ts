"use client";
import type { CharInfo, DictEntry, LevelData, Word } from "@/lib/types";

const cache = new Map<string, Promise<unknown>>();

function load<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url).then((r) => {
        if (!r.ok) throw new Error(`Không tải được ${url}`);
        return r.json();
      }).catch((e) => { cache.delete(url); throw e; }),
    );
  }
  return cache.get(url) as Promise<T>;
}

export const loadLevel = (level: number) => load<LevelData>(`/data/hsk/${level}.json`);
export const loadChars = () => load<Record<string, CharInfo>>("/data/chars.json");
export const loadSyllables = () => load<Record<string, Record<string, string>>>("/data/syllables.json");
export const loadDictCore = () => load<DictEntry[]>("/data/dict-core.json");
export const loadDict = () => load<DictEntry[]>("/data/dict.json");

/** tìm từ theo id "h3-0042" */
export async function getWordById(id: string): Promise<Word | undefined> {
  const m = id.match(/^h(\d)-/);
  if (!m) return undefined;
  const data = await loadLevel(Number(m[1]));
  for (const l of data.lessons) {
    const w = l.words.find((x) => x.id === id);
    if (w) return w;
  }
  return undefined;
}

/** tải nhiều từ theo id, gom theo cấp */
export async function getWordsByIds(ids: string[]): Promise<Map<string, Word>> {
  const levels = new Set(ids.map((id) => Number(id.match(/^h(\d)-/)?.[1])).filter(Boolean));
  const out = new Map<string, Word>();
  const wanted = new Set(ids);
  await Promise.all(
    [...levels].map(async (lv) => {
      const d = await loadLevel(lv);
      for (const l of d.lessons) for (const w of l.words) if (wanted.has(w.id)) out.set(w.id, w);
    }),
  );
  return out;
}
