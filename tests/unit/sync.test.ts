import { describe, expect, it } from "vitest";
import { compactStateForCloud, mergeProgress } from "@/lib/syncMerge";
import { pendingCloudUpdate } from "@/store/auth";
import { newCard } from "@/lib/srs";
import { INITIAL_PROGRESS_DATA, useProgress, type DataState } from "@/store/progress";

const makeState = (patch: Partial<DataState>): DataState => ({
  ...INITIAL_PROGRESS_DATA,
  ...patch,
});

describe("đồng bộ trạng thái Supabase", () => {
  it("ghi âm Pinyin đầu tiên khi bản sao từ máy chủ chưa có trường sounds", () => {
    const remote = { xp: 0, lessons: {}, cards: {} };
    const sounds = { date: "2026-12-27", keys: ["ma"] };
    const merged = mergeProgress(makeState({ sounds }), remote);
    expect(pendingCloudUpdate(merged, remote)?.sounds).toEqual(sounds);
    expect(pendingCloudUpdate(merged, { ...remote, sounds })).toBeNull();
  });

  it("phân biệt thay đổi thẻ thật với làm tròn FSRS và đổi thứ tự khóa JSONB", () => {
    const card = { ...newCard(), stability: 2.719283 };
    const local = makeState({ cards: { b: card, a: card } });
    const remote = compactStateForCloud(makeState({ cards: { a: card, b: card } }));
    expect(pendingCloudUpdate(local, remote)).toBeNull();
    local.cards.b = { ...card, reps: 1 };
    expect(pendingCloudUpdate(local, remote)?.cards.b.reps).toBe(1);
  });
});

describe("hợp nhất tiến độ đa thiết bị (mergeProgress)", () => {
  it("so sánh đúng thời gian cũ không có mili giây với chỉnh sửa và xóa cùng giây", () => {
    const before = "2026-12-19T10:00:00Z";
    const after = "2026-12-19T10:00:00.720Z";
    const original = makeState({
      notebook: "A", notebookUpdatedAt: before, settingsUpdatedAt: before,
      cards: { a: newCard(new Date(before)) },
    });
    original.cards.a.due = before;
    const changed = compactStateForCloud(makeState({
      notebook: "", notebookUpdatedAt: after, settingsUpdatedAt: after,
      settings: { ...INITIAL_PROGRESS_DATA.settings, theme: "dark" },
      deletedCards: { a: after },
    }));
    expect(changed.notebookUpdatedAt).toBe(after);
    for (const [a, b] of [[original, changed], [changed, original]]) {
      const result = mergeProgress(a, b, { nowMs: Date.parse(after) + 1000 });
      expect(result.notebook).toBe("");
      expect(result.settings.theme).toBe("dark");
      expect(result.cards.a).toBeUndefined();
    }
  });

  it("giữ thao tác xóa sổ tay sau nhiều lần đồng bộ, bảo vệ chỉnh sửa đồng thời", () => {
    const baseNotebook = "Ghi chú A";
    const old = makeState({ notebook: baseNotebook, notebookUpdatedAt: "2026-12-19T09:00:00Z" });
    const cleared = makeState({ notebook: "", notebookUpdatedAt: "2026-12-19T10:00:00Z" });
    const changed = makeState({ notebook: "Ghi chú B", notebookUpdatedAt: "2026-12-19T09:30:00Z" });
    for (const [a, b] of [[old, cleared], [cleared, old]]) {
      const result = mergeProgress(a, b, { baseNotebook });
      expect(result.notebook).toBe("");
      expect(result.notebookUpdatedAt).toBe(cleared.notebookUpdatedAt);
      expect(mergeProgress(old, result).notebook).toBe("");
      expect(mergeProgress(result, old).notebook).toBe("");
      expect(mergeProgress(result, old, { baseNotebook: "" }).notebook).toBe("");
    }
    expect(mergeProgress(cleared, changed, { baseNotebook }).notebook).toBe(changed.notebook);
    expect(mergeProgress(changed, cleared, { baseNotebook }).notebook).toBe(changed.notebook);
    expect(mergeProgress(old, makeState({})).notebook).toBe(baseNotebook);
  });

  it("gộp bài học, điểm cao nhất và XP theo ngày có tính giao hoán & lũy đẳng", () => {
    const laptop = makeState({
      xp: 60,
      xpByDay: { "2026-12-18": 40, "2026-12-19": 20 },
      lessons: {
        "h1-l001": { learned: true, passed: true, best: 0.85, stars: 1, updatedAt: "2026-12-18T10:00:00Z" },
        "h1-l002": { learned: true, passed: false, best: 0.6, stars: 0, updatedAt: "2026-12-19T08:00:00Z" },
      },
      onboarded: true,
    });
    const phone = makeState({
      xp: 80,
      xpByDay: { "2026-12-17": 30, "2026-12-19": 50 },
      lessons: {
        "h1-l001": { learned: true, passed: true, best: 0.95, stars: 2, updatedAt: "2026-12-19T09:00:00Z" },
        "h1-l003": { learned: true, passed: true, best: 1, stars: 3, updatedAt: "2026-12-19T09:30:00Z" },
      },
    });

    const ab = mergeProgress(laptop, phone);
    const ba = mergeProgress(phone, laptop);
    expect(ab).toEqual(ba);

    // Lũy đẳng: gộp lặp lại không bao giờ nhân đôi XP
    expect(mergeProgress(ab, phone)).toEqual(ab);
    expect(mergeProgress(ab, laptop)).toEqual(ab);

    expect(ab.xpByDay).toEqual({ "2026-12-17": 30, "2026-12-18": 40, "2026-12-19": 50 });
    expect(ab.xp).toBe(120);
    expect(ab.lessons["h1-l001"]).toMatchObject({ passed: true, best: 0.95, stars: 2 });
    expect(ab.lessons["h1-l002"]).toMatchObject({ learned: true, passed: false, best: 0.6 });
    expect(ab.lessons["h1-l003"]).toMatchObject({ passed: true, best: 1, stars: 3 });
  });

  it("ưu tiên thẻ FSRS có số lần ôn (reps) cao hơn và tôn trọng dấu xóa (tombstones)", () => {
    const base = newCard(new Date("2026-12-15T00:00:00Z"));
    const local = makeState({
      cards: {
        "w:h1-0001": { ...base, reps: 4, stability: 12, last_review: "2026-12-19T08:00:00Z" },
      },
      deletedCards: {
        "w:h1-0002": "2026-12-19T09:00:00Z",
      },
      deletedDecks: {
        deckOld: "2026-12-19T09:00:00Z",
      },
    });
    const remote = makeState({
      cards: {
        "w:h1-0001": { ...base, reps: 2, stability: 4, last_review: "2026-12-17T08:00:00Z" },
        "w:h1-0002": { ...base, reps: 1, stability: 2, last_review: "2026-12-18T08:00:00Z" },
        "d:deckOld:c1": { ...base, reps: 1, stability: 2, last_review: "2026-12-18T08:00:00Z" },
      },
      decks: [
        { id: "deckOld", name: "Bộ cũ đã xóa", createdAt: "2026-12-16T00:00:00Z", cards: [{ id: "c1", front: "好", back: "tốt" }] },
        { id: "deckKeep", name: "Bộ giữ lại", createdAt: "2026-12-18T00:00:00Z", cards: [{ id: "c2", front: "茶", back: "trà" }] },
      ],
    });

    const merged = mergeProgress(local, remote, { nowMs: Date.parse("2026-12-19T10:00:00Z") });
    expect(merged.cards["w:h1-0001"].reps).toBe(4);
    expect(merged.cards["w:h1-0002"]).toBeUndefined();
    expect(merged.cards["d:deckOld:c1"]).toBeUndefined();
    expect(merged.decks.map((d) => d.id)).toEqual(["deckKeep"]);
  });

  it("bảo toàn cả hai ghi chú sổ tay khi sửa lệch nhau lúc offline và cho phép xóa chủ đích khi có baseNotebook", () => {
    const a = makeState({ notebook: "Từ vựng bài 3: 便宜 (tiện nghi -> rẻ)", notebookUpdatedAt: "2026-12-19T09:00:00Z" });
    const b = makeState({ notebook: "Ngữ pháp câu chữ 把", notebookUpdatedAt: "2026-12-19T08:00:00Z" });

    const offlineMerged = mergeProgress(a, b);
    expect(offlineMerged.notebook).toContain("Từ vựng bài 3");
    expect(offlineMerged.notebook).toContain("Ngữ pháp câu chữ 把");
    // Gộp lại lần nữa vẫn giữ nguyên, không nhân bản đoạn văn
    expect(mergeProgress(offlineMerged, b).notebook).toBe(offlineMerged.notebook);

    // Khi máy A chủ đích sửa ngắn lại từ baseNotebook còn máy B chưa đổi -> lấy bản mới của máy A
    const edited = makeState({ notebook: "Đã rút gọn", notebookUpdatedAt: "2026-12-19T10:00:00Z" });
    const untouched = makeState({ notebook: "Đoạn cũ dài trước đó", notebookUpdatedAt: "2026-12-18T10:00:00Z" });
    expect(mergeProgress(edited, untouched, { baseNotebook: "Đoạn cũ dài trước đó" }).notebook).toBe("Đã rút gọn");
  });

  it("store v3 ghi nhận tombstones khi xóa thẻ/deck và hỗ trợ xóa cục bộ khi đăng xuất máy công cộng", () => {
    useProgress.getState().resetAll();
    useProgress.getState().addXp(45);
    useProgress.getState().addToReview("s:茶|chá", { id: "s:茶|chá", hz: "茶", py: "chá", vi: "trà" });
    expect(useProgress.getState().cards["s:茶|chá"]).toBeDefined();

    useProgress.getState().removeFromReview("s:茶|chá");
    expect(useProgress.getState().cards["s:茶|chá"]).toBeUndefined();
    expect(useProgress.getState().deletedCards?.["s:茶|chá"]).toBeTruthy();

    useProgress.getState().wipeForSignOut();
    expect(useProgress.getState().xp).toBe(0);
    expect(useProgress.getState().onboarded).toBe(true);
  });
});
