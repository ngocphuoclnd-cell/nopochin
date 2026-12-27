export interface DayActivity {
  review: number;   // thẻ đã ôn
  learn: number;    // bài mới đã học thẻ
  read: number;     // bài đọc / giao tiếp hoàn thành
  speak: number;    // lượt nói (shadowing, nhập vai)
  pron: number;     // câu luyện phát âm / số đếm
  synonym: number;
  dialogue: number;
  immersion: number;
  mock: number;
  translation: number;
  essay: number;
  correct: number;  // câu trả lời đúng
  answered: number; // tổng câu trả lời
}
export type ActivityKey = keyof DayActivity;
export const EMPTY_DAY: DayActivity = { review: 0, learn: 0, read: 0, speak: 0, pron: 0, synonym: 0, dialogue: 0, immersion: 0, mock: 0, translation: 0, essay: 0, correct: 0, answered: 0 };

// Each open session owns one monotonic counter per day. Restoring a backup
// never reuses the ID stored in it, even on a second device.
type Counts = DayActivity & { xp: number; reviews: number };
type Delta = Partial<Counts>;
export type Contributions = Record<string, Record<string, Delta>>;
type Totals = {
  xp: number;
  xpByDay: Record<string, number>;
  reviewsByDay: Record<string, number>;
  activity: Record<string, DayActivity>;
  contributions?: Contributions;
};
const keys = Object.keys({ ...EMPTY_DAY, xp: 0, reviews: 0 }) as (keyof Counts)[];
let writer: string | undefined;
export function resetWriter() {
  writer = undefined;
}

// Reserve one stable counter ID per starter lesson. Two offline devices may
// independently pass the same lesson before either receives the other's progress.
const starterPrefix = "57a47e".padEnd(31, "0");
export function accrueStarter(s: Totals, date: string, id: string, correct: number, total: number, award: boolean) {
  const attempts = accrue(s, date, { answered: total, correct });
  if (!award) return attempts;
  return accrue({ ...s, ...attempts }, date, { learn: 1, xp: 25 }, starterPrefix + id.slice(-1));
}

export function accrue(s: Totals, date: string, delta: Delta, counter?: string) {
  writer ??= Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, "0")).join("");
  const writers = s.contributions?.[date] ?? {};
  const source = counter ?? writer;
  const mine = { ...writers[source] };
  const day = { ...EMPTY_DAY, ...s.activity[date] };
  let changed = false;
  for (const key of keys) {
    const n = delta[key];
    if (!n || !Number.isSafeInteger(n) || n < 0) continue;
    mine[key] = (mine[key] ?? 0) + n;
    if (key !== "xp" && key !== "reviews") {
      day[key] += n;
      changed = true;
    }
  }
  const xp = (mine.xp ?? 0) - (writers[source]?.xp ?? 0);
  const reviews = (mine.reviews ?? 0) - (writers[source]?.reviews ?? 0);
  return {
    contributions: { ...s.contributions, [date]: { ...writers, [source]: mine } },
    ...(changed && { activity: { ...s.activity, [date]: day } }),
    ...(xp && { xp: s.xp + xp, xpByDay: { ...s.xpByDay, [date]: (s.xpByDay[date] ?? 0) + xp } }),
    ...(reviews && { reviewsByDay: { ...s.reviewsByDay, [date]: (s.reviewsByDay[date] ?? 0) + reviews } }),
  };
}

export function parseContributions(raw: unknown): Contributions | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const result: Contributions = {};
  for (const [date, writers] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !writers || typeof writers !== "object" || Array.isArray(writers)) return null;
    result[date] = {};
    for (const [id, values] of Object.entries(writers)) {
      if (!/^[a-f0-9]{32}$/.test(id) || !values || typeof values !== "object" || Array.isArray(values)) return null;
      const delta: Delta = {};
      for (const k of keys) {
        const n = (values as Delta)[k];
        if (n === undefined) continue;
        if (!Number.isSafeInteger(n) || n < 0) return null;
        delta[k] = n;
      }
      result[date][id] = delta;
    }
  }
  return result;
}

const sum = (map: Record<string, number>) => Object.values(map).reduce((a, b) => a + b, 0);
export function mergeCounters(a: Totals, b: Totals): Totals {
  const contributions: Contributions = {};
  const activity: Totals["activity"] = {};
  const xpByDay: Totals["xpByDay"] = {};
  const reviewsByDay: Totals["reviewsByDay"] = {};
  const awarded = new Set<string>();
  const dates = (s: Totals) => Object.keys({ ...s.activity, ...s.xpByDay, ...s.reviewsByDay, ...s.contributions });
  for (const date of [...new Set([...dates(a), ...dates(b)])].sort()) {
    const left = a.contributions?.[date] ?? {};
    const right = b.contributions?.[date] ?? {};
    const ids = Object.keys({ ...left, ...right }).sort();
    const merged: Record<string, Delta> = {};
    // On different dates retain the earliest award and all genuine attempts.
    for (const id of ids) if (!awarded.has(id)) merged[id] = {};
    const day = { ...EMPTY_DAY };
    let hasActivity = !!(a.activity[date] || b.activity[date]);
    for (const k of keys) {
      const total = (s: Totals) => (k === "xp" ? s.xpByDay[date] : k === "reviews" ? s.reviewsByDay[date] : s.activity[date]?.[k]) ?? 0;
      let oldLeft = total(a), oldRight = total(b), tracked = 0;
      for (const id of ids) {
        const x = left[id]?.[k] ?? 0, y = right[id]?.[k] ?? 0;
        oldLeft -= x;
        oldRight -= y;
        if (awarded.has(id)) continue;
        const n = Math.max(x, y);
        if (n) merged[id][k] = n;
        tracked += n;
      }
      // Pre-counter snapshots have no provenance. Count their common baseline once.
      const value = Math.max(0, oldLeft, oldRight) + tracked;
      if (!value) continue;
      if (k === "xp") xpByDay[date] = value;
      else if (k === "reviews") reviewsByDay[date] = value;
      else { day[k] = value; hasActivity = true; }
    }
    for (const id of ids) if (id.startsWith(starterPrefix)) awarded.add(id);
    if (Object.keys(merged).length) contributions[date] = merged;
    if (hasActivity) activity[date] = day;
  }
  const xp = sum(xpByDay) + Math.max(0, a.xp - sum(a.xpByDay), b.xp - sum(b.xpByDay));
  return { xp, xpByDay, reviewsByDay, activity, contributions };
}
