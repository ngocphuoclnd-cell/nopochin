"use client";
import { useEffect, useRef } from "react";
import { getSupabase } from "@/lib/supabase";
import { getLastSyncedFingerprint, stateFingerprint, useAuth } from "@/store/auth";
import { snapshot, useProgress } from "@/store/progress";

/**
 * Lắng nghe phiên đăng nhập Supabase và tự động đồng bộ tiến độ 2 chiều:
 * - Kéo & gộp ngay khi vừa mở web hoặc đăng nhập.
 * - Đẩy nền sau 1.5s khi người học có thao tác mới.
 * - Đồng bộ bù khi có mạng trở lại hoặc khi chuyển tab quay lại.
 */
export function CloudSyncEffects() {
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastVisSyncRef = useRef(0);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      useAuth.setState({ ready: true });
      return;
    }

    let active = true;

    sb.auth.getSession().then(({ data }) => {
      if (!active) return;
      const u = data.session?.user ?? null;
      useAuth.getState().setUserFromSupabase(u);
      if (u) {
        lastVisSyncRef.current = Date.now();
        void useAuth.getState().syncNow(u);
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const u = session?.user ?? null;
      if (!u) clearTimeout(debounceRef.current);
      useAuth.getState().setUserFromSupabase(u);
      if (u && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
        lastVisSyncRef.current = Date.now();
        // Tách khỏi callback đồng bộ onAuthStateChange để tránh tranh chấp khóa GoTrue trong supabase-js v2
        setTimeout(() => {
          if (active && useAuth.getState().user?.id === u.id) {
            void useAuth.getState().syncNow(u);
          }
        }, 0);
      }
    });

    const unsubProgress = useProgress.subscribe((state) => {
      if (!useAuth.getState().user) return;
      const fp = stateFingerprint(snapshot(state));
      if (fp === getLastSyncedFingerprint()) return;
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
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
      sub.subscription.unsubscribe();
      unsubProgress();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return null;
}
