"use client";
import { create } from "zustand";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, loadSupabase } from "@/lib/supabase";
import { compactStateForCloud, mergeProgress } from "@/lib/syncMerge";
import { DEFAULT_SETTINGS, INITIAL_PROGRESS_DATA, parseBackup, snapshot, useProgress, type DataState } from "@/store/progress";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
}

export interface AuthState {
  configured: boolean;
  ready: boolean;
  user: AuthUser | null;
  syncStatus: SyncStatus;
  lastSyncedAt?: string;
  errorMsg?: string;
  modalOpen: boolean;

  setModalOpen: (open: boolean) => void;
  setUserFromSupabase: (u: User | null) => void;
  setSyncStatus: (status: SyncStatus, errorMsg?: string) => void;
  signInWithPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithPassword: (email: string, password: string) => Promise<{ ok: boolean; needsOtp?: boolean; error?: string }>;
  sendEmailOtp: (email: string) => Promise<{ ok: boolean; error?: string }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithOAuth: (provider: "google" | "github") => Promise<{ ok: boolean; error?: string }>;
  syncNow: (knownUser?: User | null) => Promise<boolean>;
  overwriteCloudState: (snap: DataState) => Promise<boolean>;
  signOut: (opts?: { wipeLocal?: boolean }) => Promise<void>;
  deleteCloudData: () => Promise<{ ok: boolean; error?: string }>;
}

let lastSyncedFingerprint = "";
let lastBaseNotebook: string | undefined;
let syncInFlight: Promise<boolean> | null = null;
let authEpoch = 0;

export function getLastSyncedFingerprint(): string {
  return lastSyncedFingerprint;
}

// Supabase JSONB can reorder object keys. Preserve array order (decks, words).
function sortedObject(_key: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

export function stateFingerprint(s: DataState, canonical = false): string {
  return JSON.stringify({
    lessons: s.lessons,
    skipped: s.skipped,
    placement: s.placement,
    cards: s.cards,
    saved: s.saved,
    decks: s.decks,
    xp: s.xp,
    xpByDay: s.xpByDay,
    reviewsByDay: s.reviewsByDay,
    notebook: s.notebook,
    notebookUpdatedAt: s.notebookUpdatedAt,
    settings: s.settings,
    settingsUpdatedAt: s.settingsUpdatedAt,
    decksUpdatedAt: s.decksUpdatedAt,
    lastLesson: s.lastLesson,
    activity: s.activity,
    sounds: s.sounds,
    contributions: s.contributions,
    onboarded: s.onboarded,
    goal: s.goal,
    deletedCards: s.deletedCards,
    deletedDecks: s.deletedDecks,
  }, canonical ? sortedObject : undefined);
}

// Use the server's own defaults. Borrowing missing fields from the merge
// makes a first change (e.g. Pinyin practice) look like it was already saved.
export function pendingCloudUpdate(merged: DataState, parsed: Partial<DataState>): DataState | null {
  const remote = {
    ...INITIAL_PROGRESS_DATA,
    ...parsed,
    settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
  };
  const payload = compactStateForCloud(merged);
  const previous = compactStateForCloud(remote);
  return stateFingerprint(payload, true) === stateFingerprint(previous, true) ? null : payload;
}

export function toAuthUser(u: User | null): AuthUser | null {
  if (!u) return null;
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  return {
    id: u.id,
    email: u.email,
    name: typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : undefined,
    avatarUrl: typeof meta.avatar_url === "string" ? meta.avatar_url : undefined,
  };
}

export function translateAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "Email hoặc mật khẩu chưa đúng.";
  if (m.includes("email not confirmed")) return "Email chưa được xác nhận. Hãy mở hộp thư bấm link xác nhận hoặc dùng mục Mã OTP Email.";
  if (m.includes("user already registered")) return "Email này đã có tài khoản. Hãy chuyển sang tab Đăng nhập.";
  if (m.includes("password should be at least")) return "Mật khẩu cần tối thiểu 6 ký tự.";
  if (m.includes("rate limit") || m.includes("security purposes")) return "Bạn thao tác quá nhanh, vui lòng đợi khoảng 1 phút rồi thử lại.";
  if (m.includes("token has expired or is invalid") || m.includes("otp")) return "Mã xác nhận không đúng hoặc đã hết hạn.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Không kết nối được máy chủ. Kiểm tra lại mạng Internet.";
  return msg;
}

export const useAuth = create<AuthState>()((set, get) => ({
  configured: isSupabaseConfigured(),
  ready: false,
  user: null,
  syncStatus: "idle",
  lastSyncedAt: undefined,
  errorMsg: undefined,
  modalOpen: false,

  setModalOpen: (open) => set({ modalOpen: open, errorMsg: undefined }),

  setUserFromSupabase: (u) => {
    const next = toAuthUser(u);
    const prevId = get().user?.id;
    if (next?.id !== prevId) {
      if (prevId) {
        authEpoch++;
        syncInFlight = null;
      }
      lastSyncedFingerprint = "";
      lastBaseNotebook = undefined;
    }
    set({ user: next, ready: true, syncStatus: next ? get().syncStatus : "idle", errorMsg: undefined });
  },

  setSyncStatus: (syncStatus, errorMsg) => set({ syncStatus, errorMsg }),

  signInWithPassword: async (email, password) => {
    const sb = await loadSupabase();
    if (!sb) return { ok: false, error: "Chưa cấu hình máy chủ đồng bộ." };
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    get().setUserFromSupabase(data.user);
    await get().syncNow(data.user);
    return { ok: true };
  },

  signUpWithPassword: async (email, password) => {
    const sb = await loadSupabase();
    if (!sb) return { ok: false, error: "Chưa cấu hình máy chủ đồng bộ." };
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth/callback/` : undefined;
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    if (data.session && data.user) {
      get().setUserFromSupabase(data.user);
      await get().syncNow(data.user);
      return { ok: true, needsOtp: false };
    }
    return { ok: true, needsOtp: true };
  },

  sendEmailOtp: async (email) => {
    const sb = await loadSupabase();
    if (!sb) return { ok: false, error: "Chưa cấu hình máy chủ đồng bộ." };
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth/callback/` : undefined;
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo },
    });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    return { ok: true };
  },

  verifyEmailOtp: async (email, token) => {
    const sb = await loadSupabase();
    if (!sb) return { ok: false, error: "Chưa cấu hình máy chủ đồng bộ." };
    const cleanEmail = email.trim();
    const cleanToken = token.trim();
    let res = await sb.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: "email" });
    if (res.error) {
      res = await sb.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: "signup" });
    }
    if (res.error) return { ok: false, error: translateAuthError(res.error.message) };
    get().setUserFromSupabase(res.data.user);
    await get().syncNow(res.data.user);
    return { ok: true };
  },

  signInWithOAuth: async (provider) => {
    const sb = await loadSupabase();
    if (!sb) return { ok: false, error: "Chưa cấu hình máy chủ đồng bộ." };
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth/callback/` : undefined;
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) return { ok: false, error: translateAuthError(error.message) };
    return { ok: true };
  },

  syncNow: async (knownUser) => {
    if (syncInFlight) return syncInFlight;
    const myEpoch = authEpoch;
    syncInFlight = (async () => {
      const sb = await loadSupabase();
      if (!sb || myEpoch !== authEpoch) return false;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        set({ syncStatus: "offline" });
        return false;
      }
      let sessionUser: User | null = null;
      if (knownUser !== undefined) {
        sessionUser = knownUser;
      } else {
        const { data: sessData } = await sb.auth.getSession();
        sessionUser = sessData.session?.user ?? null;
      }
      if (myEpoch !== authEpoch) return false;
      if (!sessionUser) {
        set({ user: null, syncStatus: "idle" });
        return false;
      }
      if (!get().user) set({ user: toAuthUser(sessionUser) });
      set({ syncStatus: "syncing", errorMsg: undefined });

      try {
        // Vòng lặp khóa lạc quan (Optimistic CAS theo revision): nếu thiết bị khác ghi chen ngang sẽ tự đọc lại & gộp lại
        for (let attempt = 0; attempt < 3; attempt++) {
          const { data: row, error: selErr } = await sb
            .from("user_progress")
            .select("state, revision, updated_at")
            .eq("user_id", sessionUser.id)
            .maybeSingle();

          if (selErr) throw selErr;
          if (myEpoch !== authEpoch) return false;

          const localSnap = snapshot(useProgress.getState());
          const localFp = stateFingerprint(localSnap);

          if (row && row.state) {
            const remoteParsed = parseBackup(row.state);
            const curRev = Number(row.revision ?? 1);
            const nextRev = curRev + 1;
            if (remoteParsed) {
              const merged = mergeProgress(localSnap, remoteParsed, { baseNotebook: lastBaseNotebook });
              const mergedFp = stateFingerprint(merged);
              const payload = pendingCloudUpdate(merged, remoteParsed);

              if (mergedFp !== localFp) {
                useProgress.getState().applyMergedState(merged);
              }
              if (payload) {
                const { data: updated, error: upErr } = await sb
                  .from("user_progress")
                  .update({ user_id: sessionUser.id, state: payload, revision: nextRev })
                  .eq("user_id", sessionUser.id)
                  .eq("revision", curRev)
                  .select("revision");
                if (upErr) throw upErr;
                if (myEpoch !== authEpoch) return false;
                if (Array.isArray(updated) && updated.length === 0) {
                  if (attempt === 2) throw new Error("Tiến độ đang thay đổi trên thiết bị khác. Hãy đồng bộ lại.");
                  continue; // revision vừa đổi bởi thiết bị khác -> đọc lại & gộp lại
                }
              }
              lastSyncedFingerprint = mergedFp;
              lastBaseNotebook = merged.notebook;
            } else {
              const { data: updated, error: upErr } = await sb
                .from("user_progress")
                .update({ user_id: sessionUser.id, state: compactStateForCloud(localSnap), revision: nextRev })
                .eq("user_id", sessionUser.id)
                .eq("revision", curRev)
                .select("revision");
              if (upErr) throw upErr;
              if (myEpoch !== authEpoch) return false;
              if (Array.isArray(updated) && updated.length === 0) {
                if (attempt === 2) throw new Error("Tiến độ đang thay đổi trên thiết bị khác. Hãy đồng bộ lại.");
                continue;
              }
              lastSyncedFingerprint = localFp;
              lastBaseNotebook = localSnap.notebook;
            }
          } else {
            const { error: insErr } = await sb
              .from("user_progress")
              .insert({ user_id: sessionUser.id, state: compactStateForCloud(localSnap), revision: 1 });
            if (insErr?.code === "23505" && attempt < 2) continue;
            if (insErr) throw insErr;
            if (myEpoch !== authEpoch) return false;
            lastSyncedFingerprint = localFp;
            lastBaseNotebook = localSnap.notebook;
          }
          // Local activity can change while a slow upload is pending. Do not
          // acknowledge the new progress until the corresponding write finishes.
          if (stateFingerprint(snapshot(useProgress.getState())) !== lastSyncedFingerprint) {
            if (attempt === 2) throw new Error("Có thay đổi chưa được lưu lên đám mây. Hãy đồng bộ lại.");
            continue;
          }
          break;
        }

        if (myEpoch !== authEpoch) return false;
        set({ syncStatus: "synced", lastSyncedAt: new Date().toISOString(), errorMsg: undefined });
        return true;
      } catch (err) {
        if (myEpoch !== authEpoch) return false;
        const msg = err instanceof Error ? err.message : "Lỗi đồng bộ dữ liệu";
        const isOffline = typeof navigator !== "undefined" && (!navigator.onLine || /fetch|network/i.test(msg));
        set({ syncStatus: isOffline ? "offline" : "error", errorMsg: translateAuthError(msg) });
        return false;
      }
    })().finally(() => {
      // Also release offline, missing-session and SDK initialization exits.
      if (myEpoch === authEpoch) syncInFlight = null;
    });
    return syncInFlight;
  },

  overwriteCloudState: async (snap) => {
    const sb = await loadSupabase();
    if (!sb || !get().user) return false;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      set({ syncStatus: "offline" });
      return false;
    }
    const { data: sessData } = await sb.auth.getSession();
    const sessionUser = sessData.session?.user;
    if (!sessionUser) return false;
    if (syncInFlight) {
      await syncInFlight.catch(() => {});
    }
    set({ syncStatus: "syncing", errorMsg: undefined });
    try {
      const { data: row } = await sb
        .from("user_progress")
        .select("revision")
        .eq("user_id", sessionUser.id)
        .maybeSingle();
      const nextRev = Number(row?.revision ?? 0) + 1;
      const { error: upErr } = await sb
        .from("user_progress")
        .upsert({ user_id: sessionUser.id, state: compactStateForCloud(snap), revision: nextRev }, { onConflict: "user_id" });
      if (upErr) throw upErr;
      lastSyncedFingerprint = stateFingerprint(snap);
      lastBaseNotebook = snap.notebook;
      set({ syncStatus: "synced", lastSyncedAt: new Date().toISOString(), errorMsg: undefined });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Lỗi đồng bộ dữ liệu";
      set({ syncStatus: "error", errorMsg: translateAuthError(msg) });
      return false;
    }
  },

  signOut: async (opts) => {
    const epoch = authEpoch;
    const sb = await loadSupabase();
    if (epoch !== authEpoch || !get().user) return;
    // A direct logout can beat the 1.5 s background upload. Leave a deliberately
    // deleted cloud copy alone and never wipe pending edits without a warning.
    const dirty = () => stateFingerprint(snapshot(useProgress.getState())) !== lastSyncedFingerprint;
    if (get().syncStatus !== "idle" && (syncInFlight || dirty())) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          get().syncNow().catch(() => false),
          new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), 10_000); }),
        ]);
      } finally {
        clearTimeout(timer);
      }
      if (epoch !== authEpoch || !get().user) return;
      if (opts?.wipeLocal && dirty() &&
          !window.confirm("Còn thay đổi chưa đồng bộ. Nếu xóa dữ liệu trên máy này, bạn có thể mất các thay đổi đó. Vẫn xóa và đăng xuất?")) {
        return;
      }
    }
    authEpoch++;
    lastSyncedFingerprint = "";
    lastBaseNotebook = undefined;
    syncInFlight = null;
    set({ user: null, syncStatus: "idle", lastSyncedAt: undefined, errorMsg: undefined, modalOpen: false });
    if (opts?.wipeLocal) {
      useProgress.getState().wipeForSignOut();
    }
    if (sb) await sb.auth.signOut({ scope: "local" }).catch(() => {});
  },

  deleteCloudData: async () => {
    const sb = await loadSupabase();
    const u = get().user;
    if (!sb || !u) return { ok: false, error: "Bạn chưa đăng nhập." };
    const { error } = await sb.from("user_progress").delete().eq("user_id", u.id);
    if (error) return { ok: false, error: translateAuthError(error.message) };
    lastSyncedFingerprint = "";
    lastBaseNotebook = undefined;
    set({ syncStatus: "idle", lastSyncedAt: undefined });
    return { ok: true };
  },
}));
