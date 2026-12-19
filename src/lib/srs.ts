// Lặp lại ngắt quãng bằng thuật toán FSRS (ts-fsrs).
import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from "ts-fsrs";

export { Rating, State };
export type { Grade };

/** Thẻ lưu trong localStorage (Date -> ISO string) */
export interface StoredCard {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  last_review?: string;
}

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9, maximum_interval: 365 * 3 }));

export function toStored(c: Card): StoredCard {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps ?? 0,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.toISOString() : undefined,
  };
}

export function fromStored(s: StoredCard): Card {
  return {
    ...s,
    due: new Date(s.due),
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  } as Card;
}

export function newCard(now = new Date()): StoredCard {
  return toStored(createEmptyCard(now));
}

export function review(card: StoredCard, grade: Grade, now = new Date()): StoredCard {
  const { card: next } = scheduler.next(fromStored(card), now, grade);
  return toStored(next);
}

/** Xem trước khoảng thời gian cho 4 nút chấm */
export function previewIntervals(card: StoredCard, now = new Date()): Record<Grade, string> {
  const rec = scheduler.repeat(fromStored(card), now);
  const out = {} as Record<Grade, string>;
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]) {
    out[g] = formatInterval(rec[g].card.due.getTime() - now.getTime());
  }
  return out;
}

export function formatInterval(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} phút`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} giờ`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} ngày`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo} tháng`;
  return `${(d / 365).toFixed(1)} năm`;
}

export function isDue(card: StoredCard, now = new Date()): boolean {
  return new Date(card.due).getTime() <= now.getTime();
}
