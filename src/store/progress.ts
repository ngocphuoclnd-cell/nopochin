"use client";
// Kho tiến độ người học. Giai đoạn 1 lưu localStorage; giai đoạn 2 thay storage bằng Supabase.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { newCard, review as srsReview, type Grade, type StoredCard } from "@/lib/srs";
import { todayKey, dayDiff } from "@/lib/date";

export interface LessonProgress {
  learned?: boolean;      // đã học thẻ
  best?: number;          // điểm quiz tốt nhất (0..1)
  stars?: number;         // 0..3
  passed?: boolean;       // >= 80%
  updatedAt?: string;
}

export interface CustomCard { id: string; front: string; back: string; pinyin?: string; note?: string }
export interface CustomDeck { id: string; name: string; createdAt: string; cards: CustomCard[] }

export interface SavedWord { id: string; hz: string; py: string; vi: string; hv?: string }

export interface Settings {
  showPinyin: boolean;
  toneColors: boolean;
  traditional: boolean;
  frontSide: "zh" | "vi";
  font: "sm" | "md" | "lg";
  theme: "light" | "dark" | "system";
  dailyGoal: number;       // XP mỗi ngày
  rate: number;            // tốc độ đọc
}

export interface DayActivity {
  review: number;   // thẻ đã ôn
  learn: number;    // bài mới đã học thẻ
  read: number;     // bài đọc / giao tiếp hoàn thành
  speak: number;    // lượt nói (shadowing, nhập vai)
  pron: number;     // câu luyện phát âm / số đếm
  correct: number;  // câu trả lời đúng
  answered: number; // tổng câu trả lời
}
export type ActivityKey = keyof DayActivity;
export const EMPTY_DAY: DayActivity = { review: 0, learn: 0, read: 0, speak: 0, pron: 0, correct: 0, answered: 0 };

export type LearnGoal = "giao-tiep" | "hsk" | "ca-hai";

export interface ProgressState {
  version: number;
  lessons: Record<string, LessonProgress>;
  skipped: Record<string, boolean>;          // level đã thi vượt cấp
  cards: Record<string, StoredCard>;         // itemId -> FSRS
  saved: Record<string, SavedWord>;          // từ ngoài lộ trình (+ Ôn tập từ từ điển/bài đọc)
  decks: CustomDeck[];
  xp: number;
  xpByDay: Record<string, number>;
  reviewsByDay: Record<string, number>;
  notebook: string;
  settings: Settings;
  lastLesson?: { level: number; lesson: number };
  activity: Record<string, DayActivity>;
  onboarded: boolean;
  goal?: LearnGoal;

  addXp: (n: number) => void;
  logActivity: (k: ActivityKey, n?: number) => void;
  logAnswer: (correct: boolean) => void;
  completeOnboarding: (goal: LearnGoal, dailyGoal: number) => void;
  importBackup: (data: unknown) => boolean;
  markLearned: (lessonId: string, wordIds: string[]) => void;
  recordQuiz: (lessonId: string, score: number) => { stars: number; passed: boolean };
  skipLevel: (level: number, lessonIds: string[]) => void;
  addToReview: (itemId: string, word?: SavedWord) => void;
  removeFromReview: (itemId: string) => void;
  reviewCard: (itemId: string, grade: Grade) => void;
  setSettings: (s: Partial<Settings>) => void;
  setNotebook: (t: string) => void;
  setLastLesson: (level: number, lesson: number) => void;
  upsertDeck: (d: CustomDeck) => void;
  deleteDeck: (id: string) => void;
  resetAll: () => void;
}

export const DEFAULT_SETTINGS: Settings = {
  showPinyin: true,
  toneColors: true,
  traditional: false,
  frontSide: "zh",
  font: "md",
  theme: "light",
  dailyGoal: 50,
  rate: 0.9,
};

const initial = {
  version: 2,
  activity: {} as Record<string, DayActivity>,
  onboarded: false,
  goal: undefined as LearnGoal | undefined,
  lessons: {},
  skipped: {},
  cards: {},
  saved: {},
  decks: [],
  xp: 0,
  xpByDay: {},
  reviewsByDay: {},
  notebook: "",
  settings: DEFAULT_SETTINGS,
};

export function starsFor(score: number): number {
  if (score >= 1) return 3;
  if (score >= 0.9) return 2;
  if (score >= 0.8) return 1;
  return 0;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...initial,

      addXp: (n) => set((s) => {
        const k = todayKey();
        return { xp: s.xp + n, xpByDay: { ...s.xpByDay, [k]: (s.xpByDay[k] ?? 0) + n } };
      }),

      logActivity: (key, n = 1) => set((s) => {
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day[key] += n;
        return { activity: { ...s.activity, [k]: day } };
      }),

      logAnswer: (correct) => set((s) => {
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day.answered += 1;
        if (correct) day.correct += 1;
        return { activity: { ...s.activity, [k]: day } };
      }),

      completeOnboarding: (goal, dailyGoal) => set((s) => ({ onboarded: true, goal, settings: { ...s.settings, dailyGoal } })),

      importBackup: (data) => {
        const parsed = parseBackup(data);
        if (!parsed) return false;
        set({ ...initial, ...parsed, settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) }, version: 2 });
        return true;
      },

      markLearned: (lessonId, wordIds) => set((s) => {
        const cards = { ...s.cards };
        for (const id of wordIds) if (!cards[`w:${id}`]) cards[`w:${id}`] = newCard();
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day.learn += 1;
        return {
          cards,
          activity: { ...s.activity, [k]: day },
          lessons: { ...s.lessons, [lessonId]: { ...s.lessons[lessonId], learned: true, updatedAt: new Date().toISOString() } },
        };
      }),

      recordQuiz: (lessonId, score) => {
        const prev = get().lessons[lessonId] ?? {};
        const stars = Math.max(prev.stars ?? 0, starsFor(score));
        const passed = !!prev.passed || score >= 0.8;
        set((s) => ({
          lessons: {
            ...s.lessons,
            [lessonId]: { ...prev, learned: true, best: Math.max(prev.best ?? 0, score), stars, passed, updatedAt: new Date().toISOString() },
          },
        }));
        return { stars: starsFor(score), passed: score >= 0.8 };
      },

      skipLevel: (level, lessonIds) => set((s) => {
        const lessons = { ...s.lessons };
        for (const id of lessonIds) lessons[id] = { ...lessons[id], passed: true, stars: Math.max(lessons[id]?.stars ?? 0, 1) };
        return { lessons, skipped: { ...s.skipped, [level]: true } };
      }),

      addToReview: (itemId, word) => set((s) => ({
        cards: s.cards[itemId] ? s.cards : { ...s.cards, [itemId]: newCard() },
        saved: word ? { ...s.saved, [itemId]: word } : s.saved,
      })),

      removeFromReview: (itemId) => set((s) => {
        const cards = { ...s.cards };
        delete cards[itemId];
        const saved = { ...s.saved };
        delete saved[itemId];
        return { cards, saved };
      }),

      reviewCard: (itemId, grade) => set((s) => {
        const cur = s.cards[itemId] ?? newCard();
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day.review += 1;
        return {
          cards: { ...s.cards, [itemId]: srsReview(cur, grade) },
          reviewsByDay: { ...s.reviewsByDay, [k]: (s.reviewsByDay[k] ?? 0) + 1 },
          activity: { ...s.activity, [k]: day },
        };
      }),

      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      setNotebook: (t) => set({ notebook: t }),
      setLastLesson: (level, lesson) => set({ lastLesson: { level, lesson } }),
      upsertDeck: (d) => set((s) => ({ decks: s.decks.some((x) => x.id === d.id) ? s.decks.map((x) => (x.id === d.id ? d : x)) : [...s.decks, d] })),
      deleteDeck: (id) => set((s) => {
        const cards = Object.fromEntries(Object.entries(s.cards).filter(([k]) => !k.startsWith(`d:${id}:`)));
        return { decks: s.decks.filter((d) => d.id !== id), cards };
      }),
      resetAll: () => set({ ...initial, onboarded: true, settings: get().settings }),
    }),
    {
      name: "nopochin-progress",
      version: 2,
      // chỉ dùng localStorage ở trình duyệt (khi build tĩnh trên Node thì bỏ qua)
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") throw new Error("no localStorage");
        return window.localStorage;
      }),
      partialize: (s) => snapshot(s),
      migrate: (persisted, fromVersion) => {
        const p = persisted as Partial<ProgressState>;
        // v1 -> v2: thêm activity/onboarded; người dùng cũ coi như đã qua hướng dẫn
        const onboarded = fromVersion < 2 ? true : !!p.onboarded;
        return { ...initial, ...p, onboarded, version: 2, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } } as ProgressState;
      },
    },
  ),
);

/** Chuỗi ngày học liên tiếp (ngày có XP > 0). Hôm nay chưa học vẫn giữ chuỗi tới hôm qua. */
export function computeStreak(xpByDay: Record<string, number>, today = todayKey()): number {
  const days = new Set(Object.entries(xpByDay).filter(([, v]) => v > 0).map(([k]) => k));
  let streak = 0;
  let cursor = today;
  if (!days.has(cursor)) cursor = shiftDay(cursor, -1);
  while (days.has(cursor)) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

export function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return todayKey(dt);
}

export { dayDiff };

type DataState = Omit<ProgressState, { [K in keyof ProgressState]-?: ProgressState[K] extends (...a: never[]) => unknown ? K : never }[keyof ProgressState]>;

/** Lấy phần dữ liệu (bỏ hàm) để lưu / sao lưu */
export function snapshot(s: ProgressState): DataState {
  return Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== "function")) as DataState;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Kiểm tra file sao lưu: đúng định dạng NopoChin, kiểu dữ liệu hợp lệ */
export function parseBackup(data: unknown): Partial<DataState> | null {
  if (!isObj(data)) return null;
  const root = isObj(data.state) ? data.state : data; // chấp nhận cả {app, state} và state trần
  if (isObj(data) && data.app !== undefined && data.app !== "nopochin") return null;
  const s = root as Record<string, unknown>;
  if (!isObj(s.lessons) || !isObj(s.cards) || typeof s.xp !== "number") return null;
  for (const c of Object.values(s.cards)) {
    if (!isObj(c) || typeof c.due !== "string" || typeof c.stability !== "number") return null;
  }
  if (s.decks !== undefined && !Array.isArray(s.decks)) return null;
  return s as Partial<DataState>;
}

export function makeBackup(s: ProgressState) {
  return { app: "nopochin", exportedAt: new Date().toISOString(), version: 2, state: snapshot(s) };
}
