// Hợp nhất tiến độ học tập đa thiết bị không mất dữ liệu (Offline-first CRDT-style merge).
import { normalizeMock } from "./assessment";
import {
  DEFAULT_SETTINGS,
  EMPTY_DAY,
  INITIAL_PROGRESS_DATA,
  type ActivityKey,
  type CustomDeck,
  type DataState,
  type DayActivity,
  type LessonProgress,
} from "@/store/progress";
import type { StoredCard } from "@/lib/srs";

const NINETY_DAYS_MS = 90 * 86_400_000;

function maxIso(a?: string, b?: string): string | undefined {
  if (!a) return b;
  if (!b) return a;
  return a >= b ? a : b;
}

function isNewer(a?: string, b?: string): boolean {
  if (!a) return false;
  if (!b) return true;
  return a > b;
}

function pruneTombstones(a?: Record<string, string>, b?: Record<string, string>, nowMs = Date.now()): Record<string, string> {
  const out: Record<string, string> = {};
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const ts = maxIso(a?.[k], b?.[k]);
    if (!ts) continue;
    const t = Date.parse(ts);
    if (!Number.isNaN(t) && nowMs - t <= NINETY_DAYS_MS) out[k] = ts;
  }
  return out;
}

function pickCard(a?: StoredCard, b?: StoredCard): StoredCard {
  if (!a) return b!;
  if (!b) return a;
  const ra = a.reps ?? 0;
  const rb = b.reps ?? 0;
  if (ra !== rb) return ra > rb ? a : b;
  const la = a.last_review ?? "";
  const lb = b.last_review ?? "";
  if (la !== lb) return la > lb ? a : b;
  return (a.due ?? "") >= (b.due ?? "") ? a : b;
}

function mergeNotebook(
  localText: string,
  remoteText: string,
  localAt?: string,
  remoteAt?: string,
  baseNotebook?: string,
): { notebook: string; notebookUpdatedAt?: string } {
  const lt = localText ?? "";
  const rt = remoteText ?? "";
  const at = maxIso(localAt, remoteAt);
  if (!lt.trim()) return { notebook: rt, notebookUpdatedAt: at };
  if (!rt.trim()) return { notebook: lt, notebookUpdatedAt: at };
  if (lt.trim() === rt.trim()) return { notebook: isNewer(localAt, remoteAt) ? lt : rt, notebookUpdatedAt: at };

  // Nếu có bản gốc lần đồng bộ trước và 1 phía chưa đổi -> phía kia vừa sửa/xóa chủ đích
  if (baseNotebook !== undefined) {
    if (lt === baseNotebook && rt !== baseNotebook) return { notebook: rt, notebookUpdatedAt: remoteAt ?? at };
    if (rt === baseNotebook && lt !== baseNotebook) return { notebook: lt, notebookUpdatedAt: localAt ?? at };
  }

  // Nếu bản này bao hàm bản kia -> giữ bản đầy đủ (đảm bảo tính lũy đẳng khi gộp lặp lại)
  if (lt.includes(rt.trim())) return { notebook: lt, notebookUpdatedAt: at };
  if (rt.includes(lt.trim())) return { notebook: rt, notebookUpdatedAt: at };

  const [newer, older] = isNewer(remoteAt, localAt) ? [rt.trim(), lt.trim()] : [lt.trim(), rt.trim()];
  return { notebook: `${newer}\n\n---\n${older}`, notebookUpdatedAt: at };
}

export interface MergeOptions {
  baseNotebook?: string;
  nowMs?: number;
}

/**
 * Gộp 2 trạng thái `local` và `remote` thành 1 trạng thái duy nhất có tính giao hoán & lũy đẳng:
 * - Không bao giờ làm mất bài đã vượt qua, thẻ FSRS đã ôn, hay ghi chú sổ tay.
 * - Tôn trọng dấu xóa (deletedCards, deletedDecks) để mục đã xóa không tự hồi sinh.
 */
export function mergeProgress(localRaw: Partial<DataState>, remoteRaw: Partial<DataState>, opts: MergeOptions = {}): DataState {
  const local: DataState = { ...INITIAL_PROGRESS_DATA, ...localRaw, settings: { ...DEFAULT_SETTINGS, ...(localRaw.settings ?? {}) } };
  const remote: DataState = { ...INITIAL_PROGRESS_DATA, ...remoteRaw, settings: { ...DEFAULT_SETTINGS, ...(remoteRaw.settings ?? {}) } };

  const nowMs = opts.nowMs ?? Date.now();
  const deletedCards = pruneTombstones(local.deletedCards, remote.deletedCards, nowMs);
  const deletedDecks = pruneTombstones(local.deletedDecks, remote.deletedDecks, nowMs);

  // 1. Bài học & kiểm tra (lessons)
  const lessons: Record<string, LessonProgress> = {};
  for (const id of new Set([...Object.keys(local.lessons), ...Object.keys(remote.lessons)])) {
    const a = local.lessons[id];
    const b = remote.lessons[id];
    const entry: LessonProgress = {};
    if (a?.learned !== undefined || b?.learned !== undefined) entry.learned = Boolean(a?.learned || b?.learned);
    if (a?.passed !== undefined || b?.passed !== undefined) entry.passed = Boolean(a?.passed || b?.passed);
    if (a?.best !== undefined || b?.best !== undefined) entry.best = Math.max(a?.best ?? 0, b?.best ?? 0);
    if (a?.stars !== undefined || b?.stars !== undefined) entry.stars = Math.max(a?.stars ?? 0, b?.stars ?? 0);
    const u = maxIso(a?.updatedAt, b?.updatedAt);
    if (u) entry.updatedAt = u;
    lessons[id] = normalizeMock(id, entry);
  }

  // 2. Cấp đã vượt cấp (skipped)
  const skipped: Record<string, boolean> = {};
  for (const k of new Set([...Object.keys(local.skipped), ...Object.keys(remote.skipped)])) {
    if (local.skipped[k] || remote.skipped[k]) skipped[k] = true;
  }

  // 3. Bộ thẻ tự tạo (decks)
  const deckMap = new Map<string, CustomDeck>();
  const decksUpdatedAt: Record<string, string> = {};
  const localDecks = new Map(local.decks.map((d) => [d.id, d]));
  const remoteDecks = new Map(remote.decks.map((d) => [d.id, d]));
  for (const id of new Set([...localDecks.keys(), ...remoteDecks.keys()])) {
    const ld = localDecks.get(id);
    const rd = remoteDecks.get(id);
    const lAt = local.decksUpdatedAt?.[id] ?? ld?.createdAt;
    const rAt = remote.decksUpdatedAt?.[id] ?? rd?.createdAt;
    const bestAt = maxIso(lAt, rAt);
    const delAt = deletedDecks[id];
    if (delAt && (!bestAt || delAt >= bestAt)) continue;
    const chosen = ld && rd ? (isNewer(rAt, lAt) ? rd : ld) : (ld ?? rd)!;
    deckMap.set(id, chosen);
    if (bestAt) decksUpdatedAt[id] = bestAt;
    if (delAt) delete deletedDecks[id];
  }
  const decks = [...deckMap.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  // 4. Thẻ FSRS (cards) & từ đã lưu (saved)
  const cards: Record<string, StoredCard> = {};
  for (const id of new Set([...Object.keys(local.cards), ...Object.keys(remote.cards)])) {
    if (id.startsWith("d:")) {
      const deckId = id.split(":")[1];
      if (!deckMap.has(deckId) && deletedDecks[deckId]) continue;
    }
    const card = pickCard(local.cards[id], remote.cards[id]);
    const delAt = deletedCards[id];
    const dueMs = Date.parse(card.due);
    // Nếu thẻ chưa từng ôn (không có last_review) mà hạn due ở tương lai bất thường, không cho phép vượt mặt dấu xóa hợp lệ
    const touchAt = card.last_review ?? (!Number.isNaN(dueMs) && dueMs <= nowMs ? card.due : undefined);
    if (delAt && (!touchAt || delAt >= touchAt)) continue;
    cards[id] = card;
    if (delAt) delete deletedCards[id];
  }

  const saved = { ...remote.saved, ...local.saved };
  for (const id of Object.keys(saved)) {
    if (!cards[id] && deletedCards[id]) delete saved[id];
  }

  // 5. XP & hoạt động theo ngày (lũy đẳng, giao hoán)
  const xpByDay: Record<string, number> = {};
  for (const d of new Set([...Object.keys(local.xpByDay), ...Object.keys(remote.xpByDay)])) {
    const v = Math.max(local.xpByDay[d] ?? 0, remote.xpByDay[d] ?? 0);
    if (v > 0) xpByDay[d] = v;
  }
  const sumDailyXp = Object.values(xpByDay).reduce((acc, v) => acc + v, 0);
  const xp = Math.max(local.xp ?? 0, remote.xp ?? 0, sumDailyXp);

  const reviewsByDay: Record<string, number> = {};
  for (const d of new Set([...Object.keys(local.reviewsByDay), ...Object.keys(remote.reviewsByDay)])) {
    const v = Math.max(local.reviewsByDay[d] ?? 0, remote.reviewsByDay[d] ?? 0);
    if (v > 0) reviewsByDay[d] = v;
  }

  const activity: Record<string, DayActivity> = {};
  const actKeys = Object.keys(EMPTY_DAY) as ActivityKey[];
  for (const d of new Set([...Object.keys(local.activity), ...Object.keys(remote.activity)])) {
    const la = local.activity[d];
    const ra = remote.activity[d];
    const mergedDay = { ...EMPTY_DAY };
    for (const k of actKeys) mergedDay[k] = Math.max(la?.[k] ?? 0, ra?.[k] ?? 0);
    activity[d] = mergedDay;
  }

  // 6. Sổ tay, Cài đặt & vị trí học gần nhất
  const { notebook, notebookUpdatedAt } = mergeNotebook(
    local.notebook,
    remote.notebook,
    local.notebookUpdatedAt,
    remote.notebookUpdatedAt,
    opts.baseNotebook,
  );

  const remoteSettingsNewer = isNewer(remote.settingsUpdatedAt, local.settingsUpdatedAt);
  const settings = remoteSettingsNewer ? remote.settings : local.settings;
  const settingsUpdatedAt = maxIso(local.settingsUpdatedAt, remote.settingsUpdatedAt);

  const remoteNewer = isNewer(remote.updatedAt, local.updatedAt);
  const lastLesson = remoteNewer ? (remote.lastLesson ?? local.lastLesson) : (local.lastLesson ?? remote.lastLesson);
  const goal = remoteSettingsNewer ? (remote.goal ?? local.goal) : (local.goal ?? remote.goal);

  return {
    version: 3,
    lessons,
    skipped,
    cards,
    saved,
    decks,
    xp,
    xpByDay,
    reviewsByDay,
    notebook,
    settings,
    lastLesson,
    activity,
    onboarded: Boolean(local.onboarded || remote.onboarded),
    goal,
    updatedAt: maxIso(local.updatedAt, remote.updatedAt),
    notebookUpdatedAt,
    settingsUpdatedAt,
    decksUpdatedAt,
    deletedCards,
    deletedDecks,
  };
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function compactIso(iso: string): string {
  return iso.replace(/\.\d{3}Z$/, "Z");
}

/**
 * Rút gọn gói trạng thái trước khi đẩy lên Supabase JSONB (giảm ~40% dung lượng, giúp hồ sơ đủ 10.057 thẻ HSK 1–9
 * nằm gọn dưới ngưỡng 2 MB mà vẫn 100% tương thích ngược với `parseBackup` & `fromStored`).
 */
export function compactStateForCloud(s: DataState): DataState {
  const cards: Record<string, StoredCard> = {};
  for (const [id, c] of Object.entries(s.cards)) {
    const out: Record<string, unknown> = {
      due: compactIso(c.due),
      stability: round4(c.stability),
      difficulty: round4(c.difficulty),
    };
    if (c.scheduled_days) out.scheduled_days = c.scheduled_days;
    if (c.learning_steps) out.learning_steps = c.learning_steps;
    if (c.reps) out.reps = c.reps;
    if (c.lapses) out.lapses = c.lapses;
    if (c.state) out.state = c.state;
    if (c.last_review) out.last_review = compactIso(c.last_review);
    cards[id] = out as unknown as StoredCard;
  }

  const lessons: Record<string, LessonProgress> = {};
  for (const [id, l] of Object.entries(s.lessons)) {
    const out: LessonProgress = {};
    if (l.learned) out.learned = true;
    if (l.passed) out.passed = true;
    if (l.best !== undefined) out.best = round4(l.best);
    if (l.stars) out.stars = l.stars;
    if (l.updatedAt) out.updatedAt = compactIso(l.updatedAt);
    lessons[id] = normalizeMock(id, out);
  }

  return {
    ...s,
    cards,
    lessons,
    ...(s.updatedAt ? { updatedAt: compactIso(s.updatedAt) } : {}),
    ...(s.notebookUpdatedAt ? { notebookUpdatedAt: compactIso(s.notebookUpdatedAt) } : {}),
    ...(s.settingsUpdatedAt ? { settingsUpdatedAt: compactIso(s.settingsUpdatedAt) } : {}),
  };
}
