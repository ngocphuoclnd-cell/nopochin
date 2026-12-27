"use client";
import { useEffect, useRef } from "react";
import { hasStoredSupabaseSession, isSupabaseConfigured, loadSupabase } from "@/lib/supabase";
import { getLastSyncedFingerprint, stateFingerprint, useAuth } from "@/store/auth";
import { snapshot, useProgress } from "@/store/progress";

/**
 * Lắng nghe phiên đăng nhập Supabase và tự động đồng bộ tiến độ 2 chiều:
 * - Không tải SDK Supabase (~243 KB) cho khách vãng lai chưa từng đăng nhập.
 * - Kéo & gộp ngay khi phát hiện phiên sẵn hoặc khi người dùng đăng nhập.
 * - Đẩy nền sau 1.5s khi người học có thao tác mới, đồng bộ bù khi có mạng/chuyển tab.
 */
export function CloudSyncEffects() {
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastVisSyncRef = useRef(0);
  const authListenerAttached = useRef(false);
  const userId = useAuth((s) => s.user?.id);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      useAuth.setState({ ready: true });
      return;
    }

    let active = true;
    let authSub: { unsubscribe: () => void } | null = null;

    const attachSupabase = async () => {
      const sb = await loadSupabase();
      if (!active || !sb) {
        if (active) useAuth.setState({ ready: true });
        return;
      }
      if (!authListenerAttached.current) {
        authListenerAttached.current = true;
        const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
          if (!active) return;
          const u = session?.user ?? null;
          if (!u) clearTimeout(debounceRef.current);
          useAuth.getState().setUserFromSupabase(u);
          if (u && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
            lastVisSyncRef.current = Date.now();
            setTimeout(() => {
              if (active && useAuth.getState().user?.id === u.id) {
                void useAuth.getState().syncNow(u);
              }
            }, 0);
          }
        });
        authSub = sub.subscription;
      }

      const { data } = await sb.auth.getSession();
      if (!active) return;
      const u = data.session?.user ?? null;
      useAuth.getState().setUserFromSupabase(u);
      if (u) {
        lastVisSyncRef.current = Date.now();
        void useAuth.getState().syncNow(u);
      }
    };

    if (hasStoredSupabaseSession() || userId) {
      void attachSupabase();
    } else {
      useAuth.setState({ ready: true });
    }

    const unsubProgress = useProgress.subscribe((state) => {
      if (!useAuth.getState().user) return;
      const fp = stateFingerprint(snapshot(state));
      if (fp === getLastSyncedFingerprint()) return;
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        if (stateFingerprint(snapshot(useProgress.getState())) === getLastSyncedFingerprint()) return;
        void useAuth.getState().syncNow();
      }, 1500);
    });

    const onOnline = () => {
      if (useAuth.getState().user) void useAuth.getState().syncNow();
    };
    const onOffline = () => {
      if (useAuth.getState().user) useAuth.getState().setSyncStatus("offline");
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible" && useAuth.getState().user) {
        const now = Date.now();
        if (now - lastVisSyncRef.current > 15_000) {
          lastVisSyncRef.current = now;
          void useAuth.getState().syncNow();
        }
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      clearTimeout(debounceRef.current);
      authSub?.unsubscribe();
      authListenerAttached.current = false;
      unsubProgress();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId]);

  return null;
}
