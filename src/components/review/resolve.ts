"use client";
import type { Word } from "@/lib/types";
import type { CustomDeck, SavedWord } from "@/store/progress";
import { getWordsByIds } from "@/lib/data";

/** Chuyển itemId trong kho ôn tập thành Word để hiển thị bằng Flashcard */
export async function resolveItems(ids: string[], saved: Record<string, SavedWord>, decks: CustomDeck[]): Promise<Map<string, Word>> {
  const out = new Map<string, Word>();
  const wordIds = ids.filter((i) => i.startsWith("w:")).map((i) => i.slice(2));
  const words = await getWordsByIds(wordIds);
  for (const [id, w] of words) out.set(`w:${id}`, w);
  for (const id of ids) {
    if (id.startsWith("s:")) {
      const s = saved[id];
      if (s) out.set(id, { id, hz: s.hz, py: s.py, pn: "", hv: s.hv, vi: [s.vi], en: [], lv: 0 });
    } else if (id.startsWith("d:")) {
      const [, deckId, cardId] = id.split(":");
      const c = decks.find((d) => d.id === deckId)?.cards.find((x) => x.id === cardId);
      if (c) out.set(id, { id, hz: c.front, py: c.pinyin ?? "", pn: "", vi: [c.back], en: [], lv: 0, ex: c.note ? [{ zh: c.note, py: "" }] : undefined });
    }
  }
  return out;
}
