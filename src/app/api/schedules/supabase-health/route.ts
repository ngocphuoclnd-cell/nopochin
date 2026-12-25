import { handleSchedule } from "@vercel/schedules";
import { metric } from "@vercel/functions";

/**
 * Lịch kiểm tra sức khỏe định kỳ (Vercel Schedules — private function, không có URL công khai):
 * Gọi kiểm tra Auth & PostgREST trên Supabase mỗi 3 ngày để giám sát kết nối và giữ cơ sở dữ liệu luôn sẵn sàng,
 * đồng thời giữ nguyên 100% chính sách bảo mật RLS / REVOKE trên bảng public.user_progress.
 */
export const POST = handleSchedule(async (metadata) => {
  const startedAt = performance.now();
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const sbKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!sbUrl || !sbKey) {
    metric("supabase_health.runs", 1, { outcome: "skipped_unconfigured" });
    return;
  }

  const headers = {
    apikey: sbKey,
    Authorization: `Bearer ${sbKey}`,
  };

  try {
    const [authRes, settingsRes, restRes] = await Promise.all([
      fetch(`${sbUrl}/auth/v1/health`, {
        headers,
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`${sbUrl}/auth/v1/settings`, {
        headers,
        signal: AbortSignal.timeout(8000),
      }),
      fetch(`${sbUrl}/rest/v1/user_progress?select=updated_at&limit=1`, {
        headers,
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    const authOk = authRes.ok && settingsRes.ok;
    // PostgREST trả 401 (42501) hoặc 200 chứng tỏ PostgreSQL + lớp bảo vệ RLS đều đang hoạt động bình thường
    const restReachable = restRes.status === 200 || restRes.status === 401 || restRes.status === 403;

    if (!authOk || !restReachable) {
      metric("supabase_health.runs", 1, { outcome: "degraded" });
      throw new Error(
        `Supabase health check degraded (auth=${authRes.status}, settings=${settingsRes.status}, rest=${restRes.status})`,
      );
    }

    metric("supabase_health.runs", 1, { outcome: "ok" });
    console.log(
      `[supabase-health] ok execution=${metadata.executionId} auth=${authRes.status} settings=${settingsRes.status} rest=${restRes.status}`,
    );
  } catch (err) {
    metric("supabase_health.runs", 1, { outcome: "error" });
    throw err;
  } finally {
    metric("supabase_health.duration_ms", Math.round(performance.now() - startedAt));
  }
});
