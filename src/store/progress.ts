"use client";
// Kho tiến độ người học (v3): lưu tức thì vào localStorage (Offline-first) và hỗ trợ hợp nhất đám mây qua Supabase.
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

export interface SavedWord { id: string; hz: string; tr?: string; py: string; vi: string; hv?: string }

export interface Settings {
  showPinyin: boolean;
  toneColors: boolean;
  traditional: boolean;
  frontSide: "zh" | "vi";
  font: "sm" | "md" | "lg";
  theme: "light" | "dark" | "system";
  dailyGoal: number;       // XP mỗi ngày
  rate: number;            // tốc độ đọc
  beginnerMode?: boolean;  // ưu tiên khóa 7 Ngày Nhập Môn trước khi vào HSK 1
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
  onboardingOpen?: boolean;
  goal?: LearnGoal;

  // Siêu dữ liệu phục vụ đồng bộ đa thiết bị (v3)
  updatedAt?: string;
  notebookUpdatedAt?: string;
  settingsUpdatedAt?: string;
  decksUpdatedAt?: Record<string, string>;
  deletedCards?: Record<string, string>;
  deletedDecks?: Record<string, string>;

  addXp: (n: number) => void;
  logActivity: (k: ActivityKey, n?: number) => void;
  logAnswer: (correct: boolean) => void;
  completeOnboarding: (goal: LearnGoal, dailyGoal: number, beginnerMode?: boolean) => void;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  importBackup: (data: unknown) => boolean;
  markLearned: (lessonId: string, wordIds: string[]) => void;
  recordQuiz: (lessonId: string, score: number) => { stars: number; passed: boolean };
  skipLevel: (level: number, lessonIds: string[]) => void;
  addToReview: (itemId: string, word?: SavedWord) => void;
  removeFromReview: (itemId: string) => void;
  removeSavedWord: (itemId: string) => void;
  reviewCard: (itemId: string, grade: Grade) => void;
  setSettings: (s: Partial<Settings>) => void;
  setNotebook: (t: string) => void;
  setLastLesson: (level: number, lesson: number) => void;
  upsertDeck: (d: CustomDeck) => void;
  deleteDeck: (id: string) => void;
  resetAll: () => void;
  applyMergedState: (merged: DataState) => void;
  wipeForSignOut: () => void;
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
  beginnerMode: false,
};

export const INITIAL_PROGRESS_DATA = {
  version: 3,
  activity: {} as Record<string, DayActivity>,
  onboarded: false,
  onboardingOpen: false,
  goal: undefined as LearnGoal | undefined,
  lessons: {} as Record<string, LessonProgress>,
  skipped: {} as Record<string, boolean>,
  cards: {} as Record<string, StoredCard>,
  saved: {} as Record<string, SavedWord>,
  decks: [] as CustomDeck[],
  xp: 0,
  xpByDay: {} as Record<string, number>,
  reviewsByDay: {} as Record<string, number>,
  notebook: "",
  settings: DEFAULT_SETTINGS,
  lastLesson: undefined as { level: number; lesson: number } | undefined,
  updatedAt: undefined as string | undefined,
  notebookUpdatedAt: undefined as string | undefined,
  settingsUpdatedAt: undefined as string | undefined,
  decksUpdatedAt: {} as Record<string, string>,
  deletedCards: {} as Record<string, string>,
  deletedDecks: {} as Record<string, string>,
};

export function starsFor(score: number): number {
  if (score >= 1) return 3;
  if (score >= 0.9) return 2;
  if (score >= 0.8) return 1;
  return 0;
}

const nowIso = () => new Date().toISOString();

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...INITIAL_PROGRESS_DATA,

      addXp: (n) => set((s) => {
        const k = todayKey();
        return { xp: s.xp + n, xpByDay: { ...s.xpByDay, [k]: (s.xpByDay[k] ?? 0) + n }, updatedAt: nowIso() };
      }),

      logActivity: (key, n = 1) => set((s) => {
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day[key] += n;
        return { activity: { ...s.activity, [k]: day }, updatedAt: nowIso() };
      }),

      logAnswer: (correct) => set((s) => {
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day.answered += 1;
        if (correct) day.correct += 1;
        return { activity: { ...s.activity, [k]: day }, updatedAt: nowIso() };
      }),

      completeOnboarding: (goal, dailyGoal, beginnerMode = false) => {
        const t = nowIso();
        set((s) => ({
          onboarded: true,
          onboardingOpen: false,
          goal,
          settings: { ...s.settings, dailyGoal, beginnerMode },
          settingsUpdatedAt: t,
          updatedAt: t,
        }));
      },

      openOnboarding: () => set({ onboardingOpen: true }),
      closeOnboarding: () => set({ onboardingOpen: false }),

      importBackup: (data) => {
        const parsed = parseBackup(data);
        if (!parsed) return false;
        const t = nowIso();
        set({
          ...INITIAL_PROGRESS_DATA,
          ...parsed,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
          version: 3,
          updatedAt: t,
          settingsUpdatedAt: t,
          notebookUpdatedAt: parsed.notebook ? (parsed.notebookUpdatedAt ?? t) : undefined,
        });
        return true;
      },

      markLearned: (lessonId, wordIds) => set((s) => {
        const t = nowIso();
        const cards = { ...s.cards };
        const deletedCards = { ...(s.deletedCards ?? {}) };
        for (const id of wordIds) {
          const key = `w:${id}`;
          if (!cards[key]) cards[key] = newCard();
          delete deletedCards[key];
        }
        const k = todayKey();
        const day = { ...EMPTY_DAY, ...s.activity[k] };
        day.learn += 1;
        return {
          cards,
          deletedCards,
          activity: { ...s.activity, [k]: day },
          lessons: { ...s.lessons, [lessonId]: { ...s.lessons[lessonId], learned: true, updatedAt: t } },
          updatedAt: t,
        };
      }),

      recordQuiz: (lessonId, score) => {
        const t = nowIso();
        const prev = get().lessons[lessonId] ?? {};
        const stars = Math.max(prev.stars ?? 0, starsFor(score));
        const passed = !!prev.passed || score >= 0.8;
        set((s) => ({
          lessons: {
            ...s.lessons,
            [lessonId]: { ...prev, learned: true, best: Math.max(prev.best ?? 0, score), stars, passed, updatedAt: t },
          },
          updatedAt: t,
        }));
        return { stars: starsFor(score), passed: score >= 0.8 };
      },

      skipLevel: (level, lessonIds) => set((s) => {
        const t = nowIso();
        const lessons = { ...s.lessons };
        for (const id of lessonIds) lessons[id] = { ...lessons[id], passed: true, stars: Math.max(lessons[id]?.stars ?? 0, 1), updatedAt: t };
        const nextLv = level < 7 ? level + 1 : 7;
        const shouldAdvanceLast = !s.lastLesson || s.lastLesson.level <= level;
        return {
          lessons,
          skipped: { ...s.skipped, [level]: true },
          lastLesson: shouldAdvanceLast ? { level: nextLv, lesson: 1 } : s.lastLesson,
          updatedAt: t,
        };
      }),

      addToReview: (itemId, word) => set((s) => {
        const deletedCards = { ...(s.deletedCards ?? {}) };
        delete deletedCards[itemId];
        return {
          cards: s.cards[itemId] ? s.cards : { ...s.cards, [itemId]: newCard() },
          saved: word ? { ...s.saved, [itemId]: word } : s.saved,
          deletedCards,
          updatedAt: nowIso(),
        };
      }),

      removeFromReview: (itemId) => set((s) => {
        const t = nowIso();
        const cards = { ...s.cards };
        delete cards[itemId];
        const saved = { ...s.saved };
        delete saved[itemId];
        return { cards, saved, deletedCards: { ...(s.deletedCards ?? {}), [itemId]: t }, updatedAt: t };
      }),

      removeSavedWord: (itemId) => set((s) => {
        const t = nowIso();
        const cards = { ...s.cards };
        delete cards[itemId];
        const saved = { ...s.saved };
        delete saved[itemId];
        return { cards, saved, deletedCards: { ...(s.deletedCards ?? {}), [itemId]: t }, updatedAt: t };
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
          updatedAt: nowIso(),
        };
      }),

      setSettings: (p) => {
        const t = nowIso();
        set((s) => ({ settings: { ...s.settings, ...p }, settingsUpdatedAt: t, updatedAt: t }));
      },
      setNotebook: (txt) => {
        const t = nowIso();
        set({ notebook: txt, notebookUpdatedAt: t, updatedAt: t });
      },
      setLastLesson: (level, lesson) => set({
        lastLesson: {
          level: Math.max(1, Math.min(7, Math.floor(level) || 1)),
          lesson: Math.max(1, Math.floor(lesson) || 1),
        },
        updatedAt: nowIso(),
      }),
      upsertDeck: (d) => set((s) => {
        const t = nowIso();
        const deletedDecks = { ...(s.deletedDecks ?? {}) };
        delete deletedDecks[d.id];
        const validCardKeys = new Set(d.cards.map((c) => `d:${d.id}:${c.id}`));
        const prefix = `d:${d.id}:`;
        const cards = { ...s.cards };
        const deletedCards = { ...(s.deletedCards ?? {}) };
        for (const k of Object.keys(cards)) {
          if (k.startsWith(prefix) && !validCardKeys.has(k)) {
            delete cards[k];
            deletedCards[k] = t;
          }
        }
        return {
          decks: s.decks.some((x) => x.id === d.id) ? s.decks.map((x) => (x.id === d.id ? d : x)) : [...s.decks, d],
          cards,
          deletedCards,
          decksUpdatedAt: { ...(s.decksUpdatedAt ?? {}), [d.id]: t },
          deletedDecks,
          updatedAt: t,
        };
      }),
      deleteDeck: (id) => set((s) => {
        const t = nowIso();
        const cards = Object.fromEntries(Object.entries(s.cards).filter(([k]) => !k.startsWith(`d:${id}:`)));
        const decksUpdatedAt = { ...(s.decksUpdatedAt ?? {}) };
        delete decksUpdatedAt[id];
        return {
          decks: s.decks.filter((d) => d.id !== id),
          cards,
          decksUpdatedAt,
          deletedDecks: { ...(s.deletedDecks ?? {}), [id]: t },
          updatedAt: t,
        };
      }),
      resetAll: () => set({ ...INITIAL_PROGRESS_DATA, onboarded: false, settings: { ...get().settings, beginnerMode: false }, updatedAt: nowIso() }),
      applyMergedState: (merged) => set({
        ...INITIAL_PROGRESS_DATA,
        ...merged,
        settings: { ...DEFAULT_SETTINGS, ...(merged.settings ?? {}) },
        version: 3,
      }),
      wipeForSignOut: () => set({ ...INITIAL_PROGRESS_DATA, onboarded: true }),
    }),
    {
      name: "nopochin-progress",
      version: 3,
      // chỉ dùng localStorage ở trình duyệt (khi build tĩnh trên Node thì bỏ qua)
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") throw new Error("no localStorage");
        return window.localStorage;
      }),
      partialize: (s) => snapshot(s),
      migrate: (persisted, fromVersion) => {
        const p = (persisted ?? {}) as Partial<ProgressState>;
        // v1 -> v2+: thêm activity/onboarded; v2 -> v3: thêm siêu dữ liệu đồng bộ đám mây
        const onboarded = fromVersion < 2 ? true : !!p.onboarded;
        return {
          ...INITIAL_PROGRESS_DATA,
          ...p,
          onboarded,
          version: 3,
          settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
        } as ProgressState;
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

export type DataState = Omit<ProgressState, { [K in keyof ProgressState]-?: ProgressState[K] extends (...a: never[]) => unknown ? K : never }[keyof ProgressState]>;

/** Lấy phần dữ liệu (bỏ hàm) để lưu / sao lưu / đồng bộ đám mây */
export function snapshot(s: ProgressState | DataState): DataState {
  return Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof v !== "function" && k !== "onboardingOpen")) as DataState;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Kiểm tra file sao lưu hoặc gói dữ liệu từ đám mây: đúng định dạng NopoChin, kiểu dữ liệu hợp lệ */
export function parseBackup(data: unknown): Partial<DataState> | null {
  if (!isObj(data)) return null;
  const root = isObj(data.state) ? data.state : data;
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
  return { app: "nopochin", exportedAt: new Date().toISOString(), version: 3, state: snapshot(s) };
}
