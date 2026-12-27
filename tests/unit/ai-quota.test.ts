import { afterEach, describe, expect, it, vi } from "vitest";
import { reserveQuota } from "@/lib/aiQuota";

const actor = { actorKey: "ip:192.0.2.1", limit: 6 };

function production() {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("AI_QUOTA_SECRET", "test-only-placeholder");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-placeholder");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("hạn mức AI", () => {
  it("dùng lại phiếu khi mất phản hồi và hoàn đúng phiếu sau lỗi Gemini", async () => {
    production();
    const send = vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json(0))
      .mockResolvedValueOnce(Response.json(1));
    vi.stubGlobal("fetch", send);
    const last = await reserveQuota(actor);
    expect(last).toMatchObject({ allowed: true, remaining: 0 });
    await last.refund();
    const [a,b,c] = send.mock.calls.map(([, init]) => JSON.parse(init.body));
    expect(a).toEqual(b);
    expect(c).toEqual({ ...b, p_refund: true });
    expect(a.p_actor).toMatch(/^ip:[a-f0-9]{64}$/);
    expect(a.p_actor).not.toContain("192.0.2.1");
    expect(send.mock.calls[0][1].cache).toBe("no-store");
  });

  it("người đăng nhập dùng bộ đếm riêng, không hoàn nếu bị từ chối", async () => {
    production();
    const send = vi.fn().mockResolvedValueOnce(Response.json(-1));
    vi.stubGlobal("fetch", send);
    const denied = await reserveQuota({ actorKey: "u:student", limit: 30 });
    expect(denied.allowed).toBe(false);
    await denied.refund();
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0][1].body).p_actor).toMatch(/^u:[a-f0-9]{64}$/);
  });

  it("không cấp lượt mới ở production nếu thiếu cấu hình hoặc dữ liệu sai", async () => {
    production();
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json(null)));
    await expect(reserveQuota(actor)).rejects.toThrow("Invalid AI quota");
    vi.stubEnv("AI_QUOTA_SECRET", "");
    await expect(reserveQuota(actor)).rejects.toThrow("not configured");
  });

  it("bản cục bộ hoàn mỗi phiếu một lần", async () => {
    vi.stubEnv("AI_QUOTA_SECRET", "");
    vi.stubEnv("VERCEL_ENV", "development");
    const a = await reserveQuota(actor);
    await reserveQuota(actor);
    await a.refund();
    await a.refund();
    expect((await reserveQuota(actor)).remaining).toBe(4);
  });
});
