// Tiện ích Kho Ôn tập Chủ động: chọn thẻ Ôn tăng cường (Cram FSRS) và xuất/nhập Bộ thẻ riêng an toàn (Custom Deck JSON).
import { State, type StoredCard } from "@/lib/srs";
import type { CustomCard, CustomDeck } from "@/store/progress";

const MAX_DECK_CARDS = 500;

/**
 * Chọn tối đa `limit` thẻ ưu tiên cho chế độ Ôn tăng cường (Cram) khi hết thẻ đến hạn:
 * 1. Thẻ đang học/học lại (Learning/Relearning) ưu tiên cao nhất
 * 2. Thẻ có số lần quên (lapses) cao
 * 3. Thẻ sắp đến hạn sớm nhất
 */
export function pickCramCards(cards: Record<string, StoredCard>, limit = 20): string[] {
  const entries = Object.entries(cards);
  if (!entries.length) return [];
  return entries
    .sort(([, a], [, b]) => {
      const aLearn = a.state === State.Learning || a.state === State.Relearning ? 0 : a.state === State.New ? 1 : 2;
      const bLearn = b.state === State.Learning || b.state === State.Relearning ? 0 : b.state === State.New ? 1 : 2;
      if (aLearn !== bLearn) return aLearn - bLearn;
      if ((b.lapses ?? 0) !== (a.lapses ?? 0)) return (b.lapses ?? 0) - (a.lapses ?? 0);
      return +new Date(a.due) - +new Date(b.due);
    })
    .slice(0, limit)
    .map(([id]) => id);
}

export interface ExportedDeckFile {
  app: "nopochin-deck";
  version: 1;
  name: string;
  exportedAt: string;
  cards: { front: string; back: string; pinyin?: string; note?: string }[];
}

export function buildDeckExport(deck: CustomDeck): ExportedDeckFile {
  return {
    app: "nopochin-deck",
    version: 1,
    name: deck.name,
    exportedAt: new Date().toISOString(),
    cards: deck.cards.map((c) => ({
      front: c.front,
      back: c.back,
      ...(c.pinyin ? { pinyin: c.pinyin } : {}),
      ...(c.note ? { note: c.note } : {}),
    })),
  };
}

/** Kiểm định chặt tệp JSON Bộ thẻ nhập vào (chống crash, quá khổ và prototype pollution) */
export function parseCustomDeckImport(raw: unknown): { name: string; cards: CustomCard[] } | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.app !== "nopochin-deck") return null;
  if (typeof obj.name !== "string" || !obj.name.trim()) return null;
  if (!Array.isArray(obj.cards) || obj.cards.length === 0) return null;

  const cleanCards: CustomCard[] = [];
  for (let i = 0; i < Math.min(obj.cards.length, MAX_DECK_CARDS); i++) {
    const item = obj.cards[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const front = typeof rec.front === "string" ? rec.front.trim().slice(0, 120) : "";
    const back = typeof rec.back === "string" ? rec.back.trim().slice(0, 240) : "";
    if (!front || !back) continue;
    const pinyin = typeof rec.pinyin === "string" ? rec.pinyin.trim().slice(0, 120) : undefined;
    const note = typeof rec.note === "string" ? rec.note.trim().slice(0, 240) : undefined;
    cleanCards.push({
      id: `c${Date.now().toString(36)}-${i}`,
      front,
      back,
      ...(pinyin ? { pinyin } : {}),
      ...(note ? { note } : {}),
    });
  }

  if (!cleanCards.length) return null;
  return {
    name: obj.name.trim().slice(0, 80),
    cards: cleanCards,
  };
}
