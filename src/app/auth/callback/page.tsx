"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { loadSupabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sb = await loadSupabase();
      if (!sb) {
        if (!cancelled) router.replace("/");
        return;
      }
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        let { data } = await sb.auth.getSession();
        if (code && !data.session?.user) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          const recheck = await sb.auth.getSession();
          if (recheck.data.session?.user) {
            data = recheck.data;
          } else if (error) {
            throw error;
          }
        }
        if (cancelled) return;
        if (data.session?.user) {
          useAuth.getState().setUserFromSupabase(data.session.user);
          await useAuth.getState().syncNow();
        }
        if (!cancelled) router.replace("/");
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Không hoàn tất được phiên đăng nhập.");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="mx-auto max-w-md px-4 pt-16">
      <div className="card p-6 text-center space-y-3">
        {err ? (
          <>
            <AlertCircle className="mx-auto text-danger" size={36} />
            <h1 className="text-xl font-extrabold">Không thể xác thực</h1>
            <p className="text-sm text-muted">{err}</p>
            <button onClick={() => router.replace("/")} className="btn btn-primary">Về trang chủ</button>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto text-primary animate-spin" size={36} />
            <h1 className="text-xl font-extrabold flex items-center justify-center gap-2">
              <CheckCircle2 size={18} className="text-jade" /> Đang đồng bộ tài khoản…
            </h1>
            <p className="text-sm text-muted">Tiến độ học trên máy đang được gộp an toàn với tài khoản của bạn.</p>
          </>
        )}
      </div>
    </div>
  );
}
