import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ai-tutor/route";

const { generate, reserve, refund } = vi.hoisted(() => ({
  generate: vi.fn(), reserve: vi.fn(), refund: vi.fn(),
}));
vi.mock("ai", () => ({ generateText: generate, Output: { object: vi.fn() } }));
vi.mock("@/lib/aiQuota", () => ({ reserveQuota: reserve }));
vi.mock("@vercel/functions", () => ({ ipAddress: () => "192.0.2.1", metric: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

async function grade(sentence: string, target = "") {
  vi.stubEnv("GEMINI_API_KEY", "test-only");
  reserve.mockResolvedValue({ allowed: true, remaining: 12, refund });
  const res = await POST(new Request("https://example.test/api/ai-tutor/", {
    method: "POST", body: JSON.stringify({ mode: "sentence", sentence, target }),
  }));
  return res.json();
}

it("chấm lại phản hồi mâu thuẫn trong cùng một lượt, tính Pinyin từ câu đã sửa", async () => {
  const sentence = "我昨天不去学校。";
  const trap = "Dùng 没 thay cho 不 khi kể sự việc đã không xảy ra.";
  generate.mockResolvedValueOnce({ output: { isNatural: true, correctedZh: sentence, vietnameseTrapVi: trap } })
    .mockResolvedValueOnce({ output: { isNatural: false, correctedZh: "我昨天没去学校。", vietnameseTrapVi: trap } });
  const result = await grade(sentence, "昨天");
  expect(result).toMatchObject({ source: "gemini", isNatural: false, correctedZh: "我昨天没去学校。", quotaRemaining: 12 });
  expect(result.correctedPy).toContain("méi");
  expect(reserve).toHaveBeenCalledTimes(1);
  expect(refund).not.toHaveBeenCalled();
});

it("hoàn một lượt và bỏ điểm khi tất cả mô hình báo sai nhưng chỉ đổi dấu câu", async () => {
  generate.mockResolvedValue({ output: { isNatural: false, correctedZh: "我昨天不去学校" } });
  expect(await grade("我昨天不去学校。")).toMatchObject({ source: "offline", score: null });
  expect(refund).toHaveBeenCalledTimes(1);
});

it("giữ nguyên câu diễn tả ý muốn dù thiếu từ mục tiêu", async () => {
  const sentence = "我昨天不想去学校。";
  generate.mockResolvedValue({ output: { isNatural: true, correctedZh: sentence, score: 60 } });
  const result = await grade(sentence, "是");
  expect(result).toMatchObject({ source: "gemini", isNatural: true, correctedZh: sentence });
  expect(result.praiseVi).toContain("是");
  expect(generate).toHaveBeenCalledTimes(1);
});
