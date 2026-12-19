import { generateText, Output } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createClient } from "@supabase/supabase-js";
import { metric } from "@vercel/functions";
import { z } from "zod";
import { pinyin } from "pinyin-pro";
import {
  checkSentenceOffline,
  replyRoleplayOffline,
  type RoleplayInput,
  type SentenceCheckInput,
} from "@/lib/aiTutor";

// Bộ đếm hạn mức theo ngày trong bộ nhớ instance để bảo vệ khóa GEMINI_API_KEY chung của máy chủ
const QUOTA_AUTH_PER_DAY = 30;
const QUOTA_GUEST_PER_DAY = 6;
const quotaMap = new Map<string, { day: string; count: number }>();

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

async function resolveActor(req: Request): Promise<{ actorKey: string; limit: number }> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (token && sbUrl && sbKey) {
    try {
      const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data } = await sb.auth.getUser(token);
      if (data.user?.id) {
        return { actorKey: `u:${data.user.id}`, limit: QUOTA_AUTH_PER_DAY };
      }
    } catch {
      // ignore invalid token and fall back to guest IP limit
    }
  }

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return { actorKey: `ip:${forwarded}`, limit: QUOTA_GUEST_PER_DAY };
}

function consumeQuota(actorKey: string, limit: number): { allowed: boolean; remaining: number } {
  const day = todayUtc();
  if (quotaMap.size > 5000) quotaMap.clear();
  const cur = quotaMap.get(actorKey);
  const used = cur && cur.day === day ? cur.count : 0;
  if (used >= limit) return { allowed: false, remaining: 0 };
  quotaMap.set(actorKey, { day, count: used + 1 });
  return { allowed: true, remaining: Math.max(0, limit - (used + 1)) };
}

const sentenceSchema = z.object({
  score: z.number().min(0).max(100).describe("Điểm số nguyên trên thang 0 đến 100 (ví dụ: 65, 92; không chấm thang 10)"),
  isNatural: z.boolean(),
  correctedZh: z.string(),
  meaningVi: z.string(),
  praiseVi: z.string(),
  vietnameseTrapVi: z.string().optional(),
  alternativeZh: z.string().optional(),
});

const roleplaySchema = z.object({
  replyZh: z.string(),
  replyVi: z.string(),
  correctionZh: z.string().optional(),
  correctionVi: z.string().optional(),
});

const CANDIDATE_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"] as const;

export async function POST(request: Request) {
  const startedAt = performance.now();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const mode = body.mode === "roleplay" ? "roleplay" : "sentence";
  const byokKey = (request.headers.get("x-user-gemini-key") ?? "").trim();
  const serverKey = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? "").trim();
  const apiKey = byokKey || serverKey;

  try {
    if (mode === "sentence") {
      const sentence = typeof body.sentence === "string" ? body.sentence.trim().slice(0, 300) : "";
      const target = typeof body.target === "string" ? body.target.trim().slice(0, 80) : undefined;
      const grammarTitle = typeof body.grammarTitle === "string" ? body.grammarTitle.trim().slice(0, 120) : undefined;
      const level = Number(body.level) || 2;
      if (!sentence) {
        return Response.json({ error: "Vui lòng nhập câu tiếng Trung cần chấm." }, { status: 400 });
      }
      const input: SentenceCheckInput = { sentence, target, grammarTitle, level };

      if (!apiKey) {
        metric("ai_tutor.requests", 1, { mode, outcome: "offline_no_key" });
        return Response.json(checkSentenceOffline(input));
      }

      let remaining: number | undefined;
      if (!byokKey) {
        const actor = await resolveActor(request);
        const q = consumeQuota(actor.actorKey, actor.limit);
        if (!q.allowed) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_exceeded" });
          const fb = checkSentenceOffline(input);
          return Response.json({
            ...fb,
            quotaRemaining: 0,
            noteVi:
              actor.limit === QUOTA_GUEST_PER_DAY
                ? "Bạn đã hết 6 lượt dùng thử AI hôm nay cho khách — hãy Đăng nhập tài khoản (miễn phí 30 lượt/ngày) hoặc nhập khóa Gemini cá nhân để chấm tiếp bằng AI."
                : "Bạn đã dùng hết 30 lượt AI miễn phí hôm nay — hệ thống tự chuyển sang chấm cấu trúc nhanh Offline.",
          });
        }
        remaining = q.remaining;
      }

      const google = createGoogleGenerativeAI({ apiKey });
      const prompt = [
        "Bạn là giáo viên bản ngữ tiếng Trung chuyên dạy cho học viên người Việt Nam trên nền tảng NopoChin.",
        `Cấp độ người học: HSK ${level}.`,
        target ? `Từ vựng / cấu trúc bắt buộc sử dụng: ${target}${grammarTitle ? ` (${grammarTitle})` : ""}.` : "",
        `Câu của học viên: "${sentence}"`,
        "Nhiệm vụ:",
        "1. Chấm điểm độ đúng ngữ pháp và tự nhiên từ 0 đến 100 (nếu chưa dùng đúng từ/cấu trúc mục tiêu thì trừ điểm rõ).",
        "2. Đưa ra câu sửa chuẩn tự nhiên bằng chữ Hán giản thể (correctedZh) và nghĩa tiếng Việt (meaningVi).",
        "3. Nhận xét ngắn gọn, khích lệ bằng tiếng Việt (praiseVi).",
        "4. Nếu học viên mắc lỗi tư duy dịch từng chữ từ tiếng Việt sang tiếng Trung (sai vị trí trạng ngữ thời gian/địa điểm, nhầm 不/没, dùng 是 trước tính từ, thiếu bổ ngữ sau 把, sai lượng từ...), hãy giải thích rõ ở vietnameseTrapVi; nếu câu đã hoàn hảo thì bỏ trống vietnameseTrapVi.",
        "5. Gợi ý thêm 1 cách diễn đạt tự nhiên khác của người bản xứ phù hợp cấp độ ở alternativeZh.",
      ]
        .filter(Boolean)
        .join("\n");

      for (const modelId of CANDIDATE_MODELS) {
        try {
          const { output } = await generateText({
            model: google(modelId),
            output: Output.object({ schema: sentenceSchema }),
            prompt,
            maxOutputTokens: 1024,
            temperature: 0.25,
          });
          metric("ai_tutor.requests", 1, { mode, outcome: "gemini_ok" });
          return Response.json({
            source: "gemini",
            modelUsed: modelId,
            ...output,
            correctedPy: pinyin(output.correctedZh),
            alternativePy: output.alternativeZh ? pinyin(output.alternativeZh) : undefined,
            quotaRemaining: remaining,
          });
        } catch {
          // thử model dự phòng tiếp theo
        }
      }

      metric("ai_tutor.requests", 1, { mode, outcome: "gemini_fallback_offline" });
      return Response.json(checkSentenceOffline(input));
    }

    // ---------- CHẾ ĐỘ HỘI THOẠI NHẬP VAI ----------
    const userMessage = typeof body.userMessage === "string" ? body.userMessage.trim().slice(0, 300) : "";
    const scenarioId = typeof body.scenarioId === "string" ? body.scenarioId : "ket-ban";
    const scenarioTitle = typeof body.scenarioTitle === "string" ? body.scenarioTitle.slice(0, 100) : "Giao tiếp";
    const aiPersona = typeof body.aiPersona === "string" ? body.aiPersona.slice(0, 120) : "Người bạn Trung Quốc";
    const level = Math.min(6, Math.max(1, Number(body.level) || 2));
    const history: { role: "user" | "assistant"; zh: string }[] = Array.isArray(body.history)
      ? (body.history as unknown[])
          .slice(-6)
          .filter((m): m is { role: "user" | "assistant"; zh: string } => {
            if (!m || typeof m !== "object") return false;
            const rec = m as Record<string, unknown>;
            return (rec.role === "user" || rec.role === "assistant") && typeof rec.zh === "string";
          })
          .map((m) => ({ role: m.role, zh: m.zh.slice(0, 220) }))
      : [];

    if (!userMessage) {
      return Response.json({ error: "Vui lòng nhập lời thoại tiếng Trung." }, { status: 400 });
    }
    const rpInput: RoleplayInput = { scenarioId, scenarioTitle, aiPersona, level, history, userMessage };

    if (!apiKey) {
      metric("ai_tutor.requests", 1, { mode, outcome: "offline_no_key" });
      return Response.json(replyRoleplayOffline(rpInput));
    }

    let remaining: number | undefined;
    if (!byokKey) {
      const actor = await resolveActor(request);
      const q = consumeQuota(actor.actorKey, actor.limit);
      if (!q.allowed) {
        metric("ai_tutor.requests", 1, { mode, outcome: "quota_exceeded" });
        const fb = replyRoleplayOffline(rpInput);
        return Response.json({
          ...fb,
          quotaRemaining: 0,
          noteVi: "Đã hết lượt AI miễn phí trong ngày — đang phản hồi ở chế độ Offline.",
        });
      }
      remaining = q.remaining;
    }

    const google = createGoogleGenerativeAI({ apiKey });
    const transcript = history.map((h) => `${h.role === "assistant" ? "AI" : "Học viên"}: ${h.zh}`).join("\n");
    const prompt = [
      `Bạn đang nhập vai: ${aiPersona} trong tình huống "${scenarioTitle}".`,
      `Giới hạn từ vựng & ngữ pháp ở mức HSK ${level} (câu ngắn gọn 1–2 câu, tự nhiên, chữ Hán giản thể).`,
      transcript ? `Lịch sử hội thoại gần nhất:\n${transcript}` : "",
      `Học viên vừa nói: "${userMessage}"`,
      "Hãy trả về:",
      "- replyZh: câu đáp lại tự nhiên đúng vai và gợi mở để cuộc trò chuyện tiếp tục.",
      "- replyVi: bản dịch tiếng Việt tự nhiên của replyZh.",
      "- Nếu câu học viên vừa nói có lỗi ngữ pháp hoặc dùng từ chưa tự nhiên, điền câu sửa đúng vào correctionZh và giải thích ngắn gọn bằng tiếng Việt vào correctionVi; nếu câu đã tự nhiên thì để trống.",
    ]
      .filter(Boolean)
      .join("\n");

    for (const modelId of CANDIDATE_MODELS) {
      try {
        const { output } = await generateText({
          model: google(modelId),
          output: Output.object({ schema: roleplaySchema }),
          prompt,
          maxOutputTokens: 900,
          temperature: 0.45,
        });
        metric("ai_tutor.requests", 1, { mode, outcome: "gemini_ok" });
        return Response.json({
          source: "gemini",
          replyZh: output.replyZh,
          replyPy: pinyin(output.replyZh),
          replyVi: output.replyVi,
          correctionZh: output.correctionZh || undefined,
          correctionVi: output.correctionVi || undefined,
          quotaRemaining: remaining,
        });
      } catch {
        // thử model dự phòng tiếp theo
      }
    }

    metric("ai_tutor.requests", 1, { mode, outcome: "gemini_fallback_offline" });
    return Response.json(replyRoleplayOffline(rpInput));
  } finally {
    metric("ai_tutor.duration_ms", Math.round(performance.now() - startedAt), { mode });
  }
}
