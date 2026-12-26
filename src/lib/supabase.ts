"use client";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;
let clientPromise: Promise<SupabaseClient | null> | null = null;

export function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

/** Kiểm tra nhanh xem trình duyệt có phiên Supabase sẵn hoặc đang ở luồng OAuth/Magic-Link không (0 KB JS) */
export function hasStoredSupabaseSession(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname.startsWith("/auth/")) return true;
  if (window.location.search.includes("code=") || window.location.hash.includes("access_token=")) return true;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("sb-") && k.endsWith("-auth-token")) return true;
    }
  } catch {
    // ignore storage access errors
  }
  return false;
}

/** Trả về Supabase client nếu đã được tải sẵn trước đó */
export function getSupabase(): SupabaseClient | null {
  return client;
}

/** Nạp lười `@supabase/supabase-js` (~243 KB) chỉ khi người dùng có phiên hoặc chủ động đăng nhập */
export async function loadSupabase(): Promise<SupabaseClient | null> {
  if (typeof window === "undefined") return null;
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  if (client) return client;
  if (!clientPromise) {
    clientPromise = import("@supabase/supabase-js")
      .then(({ createClient }) => {
        client = createClient(cfg.url, cfg.key, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
        return client;
      })
      .catch(() => {
        clientPromise = null;
        return null;
      });
  }
  return clientPromise;
}
