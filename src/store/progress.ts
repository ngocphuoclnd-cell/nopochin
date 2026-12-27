"use client";
// Kho tiến độ người học (v3): lưu tức thì vào localStorage (Offline-first) và hỗ trợ hợp nhất đám mây qua Supabase.
import { LESSON_PASS, normalizeMock, passedMock } from "@/lib/assessment";
import { accrue, accrueStarter, resetWriter, parseContributions, type ActivityKey, type DayActivity, type Contributions } from "@/lib/activityCounters";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { newCard, review as srsReview, State, type Grade, type StoredCard } from "@/lib/srs";
import { todayKey, dayDiff } from "@/lib/date";

export interface LessonProgress {
  learned?: boolean;      // đã học thẻ
  best?: number;          // điểm quiz tốt nhất (0..1)
  stars?: number;         // 0..3
  passed?: boolean;
  mockRule?: number; // 1 = thi thử đạt từ 60%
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

export { EMPTY_DAY, type ActivityKey, type DayActivity } from "@/lib/activityCounters";

// Old placement tests created a one-star pass for every exempt lesson.
// Keep study history and genuine quiz scores when opening old saves.
export function earnedLessons(lessons: Record<string, LessonProgress>, skipped: Record<string, boolean>) {
  const result: Record<string, LessonProgress> = {};
  for (const [id, entry] of Object.entries(lessons)) {
    const level = /^h([1-7])-l\d+$/.exec(id)?.[1];
    if (level && skipped[level] && entry.passed && (entry.best ?? 0) < LESSON_PASS) {
      if (entry.learned || entry.best !== undefined) result[id] = { ...entry, passed: false, stars: 0 };
    } else result[id] = normalizeMock(id, entry);
  }
  return result;
}

export type LearnGoal = "giao-tiep" | "hsk" | "ca-hai";

export interface StudyDraft {
  words: string[];
  remaining: string[];
  again: Record<string, number>;
}

export interface ProgressState {
  studyDrafts?: Record<string, StudyDraft>;
  saveStudyDraft: (id: string, draft?: StudyDraft) => void;
  version: number;
  lessons: Record<string, LessonProgress>;
  skipped: Record<string, boolean>; // quyền mở bài đã có, bao gồm miễn cấp ở bản cũ
  placement?: { level: number; beginner: boolean; at: string };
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
  sounds?: { date: string; keys: string[] };
  hearSyllable: (key: string) => void;
  submitStarter: (id: string, correct: number, total: number) => boolean;
  contributions?: Contributions;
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
  completeOnboarding: (goal: LearnGoal, dailyGoal: number, beginnerMode?: boolean, startLevel?: number) => void;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  importBackup: (data: unknown) => boolean;
  markLearned: (lessonId: string, wordIds: string[], studyXp?: number) => void;
  recordQuiz: (lessonId: string, score: number) => { stars: number; passed: boolean };
  skipLevel: (level: number) => void;
  addToReview: (itemId: string, word?: SavedWord) => void;
  removeFromReview: (itemId: string) => void;
  removeSavedWord: (itemId: string) => void;
  reviewCard: (itemId: string, grade: Grade, xp?: number) => void;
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
  studyDrafts: undefined,
  version: 3,
  contributions: {} as Contributions,
  activity: {} as Record<string, DayActivity>,
  sounds: undefined as ProgressState["sounds"],
  onboarded: false,
  onboardingOpen: false,
  goal: undefined as LearnGoal | undefined,
  lessons: {} as Record<string, LessonProgress>,
  skipped: {} as Record<string, boolean>,
  placement: undefined as ProgressState["placement"],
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

const STORAGE_KEY = "nopochin-progress";
let lastStored: string | null = null;

// Read the latest snapshot before an action even if the tab was suspended
// and its storage event hasn't been dispatched yet. Hydration does not write.
function refreshFromStorage(): void {
  if (typeof window === "undefined" || !useProgress.persist) return;
  if (window.localStorage.getItem(STORAGE_KEY) !== lastStored) {
    void useProgress.persist.rehydrate();
  }
}

// Serialize ratings and the theme switch across same-origin tabs where supported.
// Keep actions synchronous inside the lock so the next tab sees the complete write.
export function withProgressLock(action: (state: ProgressState) => void) {
  const run = () => {
    refreshFromStorage();
    action(useProgress.getState());
  };
  if (typeof navigator !== "undefined" && navigator.locks) return navigator.locks.request(STORAGE_KEY, run);
  run();
}

type WriteProgress = (change: Partial<ProgressState> | ((state: ProgressState) => Partial<ProgressState>)) => void;
function withLatestProgress(createState: (set: WriteProgress, get: () => ProgressState) => ProgressState) {
  return (write: WriteProgress, read: () => ProgressState) => createState(
    change => { refreshFromStorage(); write(change); },
    () => { refreshFromStorage(); return read(); },
  );
}

export const useProgress = create<ProgressState>()(
  persist(
    withLatestProgress((set, get) => ({
      ...INITIAL_PROGRESS_DATA,

      addXp: (n) => set((s) => ({ ...accrue(s, todayKey(), { xp: n }), updatedAt: nowIso() })),

      hearSyllable: key => {
        if (!/^[a-z]{1,8}$/.test(key)) return;
        const date = todayKey();
        const prev = get().sounds;
        const keys = prev?.date === date ? prev.keys : [];
        if (keys.length < 5 && !keys.includes(key)) set({ sounds: { date, keys: [...keys, key] }, updatedAt: nowIso() });
      },
      submitStarter: (id, correct, total) => {
        if (!/^starter-[1-7]$/.test(id) || !Number.isInteger(total) || !Number.isInteger(correct) ||
            total < 1 || correct < 0 || correct > total) return false;
        const s = get(), prev = s.lessons[id], t = nowIso();
        const score = correct / total;
        const award = !prev?.passed && score >= LESSON_PASS;
        set({
          ...accrueStarter(s, todayKey(), id, correct, total, award),
          lessons: { ...s.lessons, [id]: {
            ...prev, learned: true, passed: !!prev?.passed || award,
            best: Math.max(prev?.best ?? 0, score), stars: Math.max(prev?.stars ?? 0, starsFor(score)), updatedAt: t,
          } },
          updatedAt: t,
        });
        return award;
      },
      logActivity: (key, n = 1) => set((s) => ({ ...accrue(s, todayKey(), { [key]: n }), updatedAt: nowIso() })),

      logAnswer: (correct) => set((s) => ({
        ...accrue(s, todayKey(), { answered: 1, correct: Number(correct) }), updatedAt: nowIso(),
      })),

      completeOnboarding: (goal, dailyGoal, beginnerMode = false, startLevel) => {
        const t = nowIso();
        set((s) => ({
          onboarded: true,
          onboardingOpen: false,
          goal,
          ...(startLevel ? {
            placement: { level: startLevel, beginner: beginnerMode, at: t },
            lastLesson: { level: startLevel, lesson: 1 },
          } : {}),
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
        resetWriter();
        const t = nowIso();
        set({
          ...INITIAL_PROGRESS_DATA,
          ...parsed,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
          version: 3,
          updatedAt: t,
          settingsUpdatedAt: t,
          notebookUpdatedAt: parsed.notebookUpdatedAt ?? (parsed.notebook ? t : undefined),
        });
        return true;
      },

      saveStudyDraft: (id, draft) => set((s) => {
        const studyDrafts = { ...s.studyDrafts };
        if (draft) studyDrafts[id] = draft;
        else delete studyDrafts[id];
        return { studyDrafts };
      }),

      markLearned: (lessonId, wordIds, studyXp = 0) => set((s) => {
        const studyDrafts = { ...s.studyDrafts };
        if (studyXp) delete studyDrafts[lessonId];
        const t = nowIso();
        const cards = { ...s.cards };
        const deletedCards = { ...(s.deletedCards ?? {}) };
        for (const id of wordIds) {
          const key = `w:${id}`;
          if (!cards[key]) cards[key] = newCard();
          delete deletedCards[key];
        }
        return {
          cards,
          deletedCards,
          studyDrafts,
          ...accrue(s, todayKey(), { learn: 1, xp: studyXp }),
          lessons: { ...s.lessons, [lessonId]: { ...s.lessons[lessonId], learned: true, updatedAt: t } },
          updatedAt: t,
        };
      }),

      recordQuiz: (lessonId, score) => {
        const t = nowIso();
        const prev = get().lessons[lessonId] ?? {};
        const stars = Math.max(prev.stars ?? 0, starsFor(score));
        const passed = lessonId.startsWith("m:") ? passedMock(score) : score >= LESSON_PASS;
        set((s) => ({
          lessons: {
            ...s.lessons,
            [lessonId]: normalizeMock(lessonId, {
              ...prev, learned: !/^h[1-7]-l/.test(lessonId) || !!prev.learned || passed, best: Math.max(prev.best ?? 0, score), stars,
              passed: !!prev.passed || passed, updatedAt: t,
            }),
          },
          updatedAt: t,
        }));
        return { stars: starsFor(score), passed };
      },

      skipLevel: (level) => set((s) => {
        const t = nowIso();
        const nextLv = level < 7 ? level + 1 : 7;
        const shouldAdvanceLast = !s.lastLesson || s.lastLesson.level <= level;
        return {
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

      reviewCard: (itemId, grade, xp = 0) => set((s) => {
        const cur = s.cards[itemId] ?? newCard();
        return {
          cards: { ...s.cards, [itemId]: srsReview(cur, grade) },
          ...accrue(s, todayKey(), { review: 1, reviews: 1, xp }),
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
      resetAll: () => {
        resetWriter();
        set({ ...INITIAL_PROGRESS_DATA, onboarded: false, settings: { ...get().settings, beginnerMode: false }, updatedAt: nowIso() });
      },
      applyMergedState: (merged) => set({
        ...INITIAL_PROGRESS_DATA,
        ...merged,
        studyDrafts: get().studyDrafts,
        settings: { ...DEFAULT_SETTINGS, ...(merged.settings ?? {}) },
        version: 3,
      }),
      wipeForSignOut: () => {
        resetWriter();
        set({ ...INITIAL_PROGRESS_DATA, onboarded: true });
      },
    })),
    {
      name: STORAGE_KEY,
      version: 3,
      // chỉ dùng localStorage ở trình duyệt (khi build tĩnh trên Node thì bỏ qua)
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") throw new Error("no localStorage");
        const storage = window.localStorage;
        return {
          getItem(key) {
            lastStored = storage.getItem(key);
            return lastStored;
          },
          setItem(key, value) {
            storage.setItem(key, value);
            lastStored = value;
          },
          removeItem(key) {
            storage.removeItem(key);
            lastStored = null;
          },
        };
      }),
      // Phiên dở dang chỉ thuộc thiết bị này, không đưa vào gói đồng bộ.
      partialize: (s) => ({ ...snapshot(s), studyDrafts: s.studyDrafts }),
      merge: (persisted, current) => {
        // A replacement (reset, sign-out, backup) may omit cleared fields.
        const saved = persisted as Partial<ProgressState> | undefined;
        const state = {
          ...current, ...INITIAL_PROGRESS_DATA, ...saved,
          settings: { ...DEFAULT_SETTINGS, ...saved?.settings },
          onboardingOpen: current.onboardingOpen,
        };
        state.lessons = earnedLessons(state.lessons, state.skipped);
        return state;
      },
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

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) refreshFromStorage();
  });
  window.addEventListener("pageshow", refreshFromStorage);
  window.addEventListener("focus", refreshFromStorage);
}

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
  return Object.fromEntries(Object.entries(s).filter(([k, v]) => typeof v !== "function" && k !== "onboardingOpen" && k !== "studyDrafts")) as DataState;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function cleanRecord<T>(raw: unknown, check: (v: unknown) => T | null): Record<string, T> | null {
  if (!isObj(raw)) return null;
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    const ok = check(v);
    if (ok !== null) out[k] = ok;
  }
  return out;
}

/** Kiểm tra file sao lưu hoặc gói dữ liệu từ đám mây: đúng định dạng NopoChin, kiểu dữ liệu hợp lệ tuyệt đối */
export function parseBackup(data: unknown): Partial<DataState> | null {
  if (!isObj(data)) return null;
  const root = isObj(data.state) ? data.state : data;
  if (data.app !== undefined && data.app !== "nopochin") return null;
  const s = root as Record<string, unknown>;
  if (!isObj(s.lessons) || !isObj(s.cards) || typeof s.xp !== "number" || !Number.isFinite(s.xp) || s.xp < 0) return null;

  const cards: Record<string, StoredCard> = {};
  for (const [k, c] of Object.entries(s.cards)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    if (!isObj(c) || typeof c.due !== "string" || typeof c.stability !== "number" || !Number.isFinite(c.stability)) return null;
    if (c.difficulty !== undefined && (typeof c.difficulty !== "number" || !Number.isFinite(c.difficulty))) return null;
    cards[k] = {
      due: c.due,
      stability: c.stability,
      difficulty: typeof c.difficulty === "number" ? c.difficulty : 5,
      scheduled_days: typeof c.scheduled_days === "number" && Number.isFinite(c.scheduled_days) ? c.scheduled_days : 0,
      learning_steps: typeof c.learning_steps === "number" && Number.isFinite(c.learning_steps) ? c.learning_steps : 0,
      reps: typeof c.reps === "number" && Number.isFinite(c.reps) ? c.reps : 0,
      lapses: typeof c.lapses === "number" && Number.isFinite(c.lapses) ? c.lapses : 0,
      state: c.state === 0 || c.state === 1 || c.state === 2 || c.state === 3 ? (c.state as State) : State.New,
      ...(typeof c.last_review === "string" ? { last_review: c.last_review } : {}),
    };
  }

  const lessons = cleanRecord<LessonProgress>(s.lessons, (v) => {
    if (!isObj(v)) return null;
    const entry: LessonProgress = {};
    if (typeof v.learned === "boolean") entry.learned = v.learned;
    if (typeof v.passed === "boolean") entry.passed = v.passed;
    if (typeof v.best === "number" && Number.isFinite(v.best)) entry.best = v.best;
    if (typeof v.stars === "number" && Number.isFinite(v.stars)) entry.stars = v.stars;
    if (typeof v.updatedAt === "string") entry.updatedAt = v.updatedAt;
    return entry;
  });
  if (!lessons) return null;


  let decks: CustomDeck[] | undefined;
  if (s.decks !== undefined) {
    if (!Array.isArray(s.decks)) return null;
    decks = [];
    for (const d of s.decks) {
      if (!isObj(d) || typeof d.id !== "string" || typeof d.name !== "string" || !Array.isArray(d.cards)) return null;
      const validCards: CustomCard[] = [];
      for (const card of d.cards) {
        if (!isObj(card) || typeof card.id !== "string" || typeof card.front !== "string" || typeof card.back !== "string") return null;
        validCards.push({
          id: card.id,
          front: card.front,
          back: card.back,
          ...(typeof card.pinyin === "string" ? { pinyin: card.pinyin } : {}),
          ...(typeof card.note === "string" ? { note: card.note } : {}),
        });
      }
      decks.push({
        id: d.id,
        name: d.name,
        createdAt: typeof d.createdAt === "string" ? d.createdAt : new Date().toISOString(),
        cards: validCards,
      });
    }
  }

  if (s.settings !== undefined && !isObj(s.settings)) return null;
  if (s.saved !== undefined && !isObj(s.saved)) return null;
  if (s.xpByDay !== undefined && !isObj(s.xpByDay)) return null;
  if (s.reviewsByDay !== undefined && !isObj(s.reviewsByDay)) return null;
  if (s.activity !== undefined && !isObj(s.activity)) return null;
  if (s.skipped !== undefined && !isObj(s.skipped)) return null;
  if (s.notebook !== undefined && typeof s.notebook !== "string") return null;

  const numMap = (raw: unknown) =>
    cleanRecord<number>(raw, (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null)) ?? {};
  const strMap = (raw: unknown) =>
    cleanRecord<string>(raw, (v) => (typeof v === "string" ? v : null)) ?? {};

  const saved = s.saved
    ? cleanRecord<SavedWord>(s.saved, (v) =>
        isObj(v) && typeof v.id === "string" && typeof v.hz === "string" && typeof v.py === "string" && typeof v.vi === "string"
          ? {
              id: v.id,
              hz: v.hz,
              py: v.py,
              vi: v.vi,
              ...(typeof v.tr === "string" ? { tr: v.tr } : {}),
              ...(typeof v.hv === "string" ? { hv: v.hv } : {}),
            }
          : null,
      ) ?? {}
    : undefined;

  const contributions = parseContributions(s.contributions === undefined ? {} : s.contributions);
  if (!contributions) return null;
  const activity = s.activity
    ? cleanRecord<DayActivity>(s.activity, (v) => {
        if (!isObj(v)) return null;
        const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
        return {
          review: n(v.review),
          learn: n(v.learn),
          read: n(v.read),
          speak: n(v.speak),
          pron: n(v.pron),
          synonym: n(v.synonym), dialogue: n(v.dialogue), immersion: n(v.immersion), mock: n(v.mock),
          translation: n(v.translation),
          essay: n(v.essay),
          correct: n(v.correct),
          answered: n(v.answered),
        };
      }) ?? {}
    : undefined;

  const skipped = s.skipped
    ? cleanRecord<boolean>(s.skipped, (v) => (typeof v === "boolean" ? v : null)) ?? {}
    : undefined;

  const settings = isObj(s.settings)
    ? ({
        showPinyin: typeof s.settings.showPinyin === "boolean" ? s.settings.showPinyin : DEFAULT_SETTINGS.showPinyin,
        toneColors: typeof s.settings.toneColors === "boolean" ? s.settings.toneColors : DEFAULT_SETTINGS.toneColors,
        traditional: typeof s.settings.traditional === "boolean" ? s.settings.traditional : DEFAULT_SETTINGS.traditional,
        frontSide: s.settings.frontSide === "vi" ? "vi" : "zh",
        font: s.settings.font === "sm" || s.settings.font === "lg" ? s.settings.font : "md",
        theme: s.settings.theme === "dark" || s.settings.theme === "system" ? s.settings.theme : "light",
        dailyGoal:
          typeof s.settings.dailyGoal === "number" && Number.isFinite(s.settings.dailyGoal) && s.settings.dailyGoal > 0
            ? s.settings.dailyGoal
            : DEFAULT_SETTINGS.dailyGoal,
        rate:
          typeof s.settings.rate === "number" && Number.isFinite(s.settings.rate) && s.settings.rate >= 0.5 && s.settings.rate <= 1.5
            ? s.settings.rate
            : DEFAULT_SETTINGS.rate,
        beginnerMode: typeof s.settings.beginnerMode === "boolean" ? s.settings.beginnerMode : DEFAULT_SETTINGS.beginnerMode,
      } satisfies Settings)
    : undefined;

  const lastLesson =
    isObj(s.lastLesson) &&
    typeof s.lastLesson.level === "number" &&
    Number.isFinite(s.lastLesson.level) &&
    typeof s.lastLesson.lesson === "number" &&
    Number.isFinite(s.lastLesson.lesson)
      ? {
          level: Math.max(1, Math.min(7, Math.floor(s.lastLesson.level))),
          lesson: Math.max(1, Math.floor(s.lastLesson.lesson)),
        }
      : undefined;

  return {
    version: 3,
    lessons: earnedLessons(lessons, skipped ?? {}),
    contributions,
    cards,
    xp: s.xp,
    ...(skipped ? { skipped } : {}),
    ...(isObj(s.placement) && typeof s.placement.level === "number" &&
      Number.isInteger(s.placement.level) && s.placement.level >= 1 && s.placement.level <= 7 &&
      typeof s.placement.at === "string" && Number.isFinite(Date.parse(s.placement.at))
      ? { placement: { level: s.placement.level, at: s.placement.at, beginner: s.placement.beginner === true } } : {}),
    ...(saved ? { saved } : {}),
    ...(decks ? { decks } : {}),
    ...(s.xpByDay ? { xpByDay: numMap(s.xpByDay) } : {}),
    ...(s.reviewsByDay ? { reviewsByDay: numMap(s.reviewsByDay) } : {}),
    ...(activity ? { activity } : {}),
    ...(isObj(s.sounds) && typeof s.sounds.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.sounds.date) &&
      Array.isArray(s.sounds.keys) ? { sounds: { date: s.sounds.date, keys: [...new Set(s.sounds.keys.filter(
        (k): k is string => typeof k === "string" && /^[a-z]{1,8}$/.test(k)))].slice(0, 5) } } : {}),
    ...(typeof s.notebook === "string" ? { notebook: s.notebook } : {}),
    ...(settings ? { settings } : {}),
    ...(lastLesson ? { lastLesson } : {}),
    ...(typeof s.onboarded === "boolean" ? { onboarded: s.onboarded } : {}),
    ...(s.goal === "giao-tiep" || s.goal === "hsk" || s.goal === "ca-hai" ? { goal: s.goal } : {}),
    ...(typeof s.updatedAt === "string" ? { updatedAt: s.updatedAt } : {}),
    ...(typeof s.notebookUpdatedAt === "string" ? { notebookUpdatedAt: s.notebookUpdatedAt } : {}),
    ...(typeof s.settingsUpdatedAt === "string" ? { settingsUpdatedAt: s.settingsUpdatedAt } : {}),
    ...(isObj(s.decksUpdatedAt) ? { decksUpdatedAt: strMap(s.decksUpdatedAt) } : {}),
    ...(isObj(s.deletedCards) ? { deletedCards: strMap(s.deletedCards) } : {}),
    ...(isObj(s.deletedDecks) ? { deletedDecks: strMap(s.deletedDecks) } : {}),
  };
}

export function makeBackup(s: ProgressState) {
  return { app: "nopochin", exportedAt: new Date().toISOString(), version: 3, state: snapshot(s) };
}
