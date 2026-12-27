import { generateText, Output } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createClient } from "@supabase/supabase-js";
import { ipAddress, metric } from "@vercel/functions";
import { reserveQuota, type QuotaActor } from "@/lib/aiQuota";
import { z } from "zod";
import { pinyin } from "pinyin-pro";
import {
  ROLEPLAY_SCENARIOS,
  PRESET_TARGETS,
  SENTENCE_FULL_XP_SCORE,
  checkSentenceOffline,
  extractRequiredTokens,
  computeVerbatimOverlapPct,
  countHanChars,
  countWrittenConnectors,
  gradeEssayOffline,
  gradeTranslationOffline,
  replyRoleplayOffline,
  type EssayInput,
  type EssayTaskType,
  type RoleplayInput,
  type SentenceCheckInput,
  type TranslationDirection,
  type TranslationInput,
} from "@/lib/aiTutor";

// Keep in sync with the daily limits in shared_ai_quota.sql.
const QUOTA_AUTH_PER_DAY = 30;
const QUOTA_GUEST_PER_DAY = 6;

async function resolveActor(req: Request): Promise<QuotaActor> {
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

  const ip =
    ipAddress(req) ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";
  return { actorKey: `ip:${ip}`, limit: QUOTA_GUEST_PER_DAY };
}

function isAuthKeyError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const rec = err as Record<string, unknown>;
  const status = typeof rec.statusCode === "number" ? rec.statusCode : typeof rec.status === "number" ? rec.status : 0;
  if (status === 400 || status === 401 || status === 403) return true;
  const msg = String(rec.message ?? "");
  return /api.?key|permission|unauthorized|unauthenticated|forbidden|invalid.*key/i.test(msg);
}

const sentenceSchema = z.object({
  score: z.number().min(0).max(100).describe("Điểm số nguyên trên thang 0 đến 100 (ví dụ: 65, 92; không chấm thang 10)"),
  isNatural: z.boolean().describe("Chỉ đúng khi câu gốc không cần sửa ngữ pháp hoặc cách dùng từ"),
  correctedZh: z.string().describe("Giữ nguyên câu tự nhiên. Nếu có lỗi, phải trả về câu đã sửa lỗi đó."),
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

const translationSchema = z.object({
  score: z.number().min(0).max(100),
  accuracy: z.number().min(0).max(100),
  fluency: z.number().min(0).max(100),
  register: z.number().min(0).max(100),
  referenceTarget: z.string(),
  feedbackVi: z.string(),
  notesVi: z.array(z.string()).max(5),
  upgradedTerms: z
    .array(z.object({ from: z.string(), to: z.string(), noteVi: z.string() }))
    .max(4)
    .optional(),
});

const essaySchema = z.object({
  score: z.number().min(0).max(100),
  content: z.number().min(0).max(100),
  grammar: z.number().min(0).max(100),
  vocabulary: z.number().min(0).max(100),
  coherence: z.number().min(0).max(100),
  feedbackVi: z.string(),
  strengthsVi: z.array(z.string()).max(4),
  issuesVi: z.array(z.string()).max(5),
  polishedZh: z.string(),
  writtenUpgrades: z
    .array(z.object({ spoken: z.string(), written: z.string(), noteVi: z.string() }))
    .max(5)
    .optional(),
});

const CANDIDATE_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"] as const;

type TutorMode = "sentence" | "roleplay" | "translate" | "essay";

function parseMode(raw: unknown): TutorMode {
  if (raw === "roleplay" || raw === "translate" || raw === "essay") return raw;
  return "sentence";
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const mode = parseMode(body.mode);
  const byokKey = (request.headers.get("x-user-gemini-key") ?? "").trim();
  const serverKey = (process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? "").trim();
  const apiKey = byokKey || serverKey;

  try {
    // ========== 1. CHẤM ĐẶT CÂU ==========
    if (mode === "sentence") {
      const sentence = typeof body.sentence === "string" ? body.sentence.trim().slice(0, 300) : "";
      const target = typeof body.target === "string" ? body.target.trim().slice(0, 80) : undefined;
      const grammarTitle = typeof body.grammarTitle === "string" ? body.grammarTitle.trim().slice(0, 120) : undefined;
      const level = Math.min(7, Math.max(1, Number(body.level) || 2));
      if (!sentence) {
        return Response.json({ error: "Vui lòng nhập câu tiếng Trung cần chấm." }, { status: 400 });
      }
      const input: SentenceCheckInput = { sentence, target, grammarTitle, level };
      const required = extractRequiredTokens(target);
      const missing = required.filter(token => !sentence.includes(token));

      if (!apiKey) {
        metric("ai_tutor.requests", 1, { mode, outcome: "offline_no_key" });
        return Response.json(checkSentenceOffline(input, pinyin));
      }

      let refund: (() => Promise<void>) | undefined;
      let reservedRemaining: number | undefined;
      if (!byokKey) {
        const actor = await resolveActor(request);
        const q = await reserveQuota(actor).catch(() => null);
        if (!q) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_unavailable" });
          return Response.json({ error: "Tạm thời chưa kiểm tra được hạn mức AI." }, { status: 503 });
        }
        refund = q.refund;
        if (!q.allowed) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_exceeded" });
          const fb = checkSentenceOffline(input, pinyin);
          return Response.json({
            ...fb,
            quotaRemaining: 0,
            noteVi:
              actor.limit === QUOTA_GUEST_PER_DAY
                ? "Bạn đã hết 6 lượt dùng thử AI hôm nay cho khách — hãy Đăng nhập tài khoản (miễn phí 30 lượt/ngày) hoặc nhập khóa Gemini cá nhân để chấm tiếp bằng AI."
                : "Bạn đã dùng hết 30 lượt AI miễn phí hôm nay — hệ thống tự chuyển sang chấm cấu trúc nhanh Offline.",
          });
        }
        reservedRemaining = q.remaining;
      }

      const google = createGoogleGenerativeAI({ apiKey });
      const prompt = [
        "Bạn là giáo viên bản ngữ tiếng Trung chuyên dạy cho học viên người Việt Nam trên nền tảng NopoChin.",
        `Cấp độ người học: ${level === 7 ? "HSK 7–9 (C1–C2)" : `HSK ${level}`}.`,
        target ? `Từ vựng / cấu trúc bắt buộc sử dụng: ${target}${grammarTitle ? ` (${grammarTitle})` : ""}.` : "",
        `Câu của học viên: "${sentence}"`,
        "Nhiệm vụ:",
        "1. Chấm điểm độ đúng ngữ pháp và tự nhiên từ 0 đến 100 (nếu chưa dùng đúng từ/cấu trúc mục tiêu thì trừ điểm rõ).",
        "2. Đánh giá isNatural theo chính câu đã viết, độc lập với việc đáp ứng mục tiêu. Nếu câu tự nhiên, giữ nguyên câu trong correctedZh và dịch câu gốc trong meaningVi. Nếu sai, sửa tự nhiên bằng chữ Hán giản thể và dịch câu đã sửa.",
        missing.length ? "Câu thiếu thành phần mục tiêu. Không chèn từ bắt buộc một cách gượng ép vào câu đúng, không coi thiếu mục tiêu là lỗi ngữ pháp. Hãy đưa ví dụ riêng dùng đúng cấu trúc ở alternativeZh." : "",
        "Khi kể một hành động đã không xảy ra trong quá khứ, phân biệt 没(有) với 不 chỉ ý muốn, thói quen hoặc sự từ chối. Ví dụ 我昨天不去学校。 khi kể sự việc cần sửa thành 我昨天没去学校。 nhưng 我昨天不想去学校。 là tự nhiên.",
        "3. Nhận xét ngắn gọn, khích lệ bằng tiếng Việt (praiseVi).",
        "4. Nếu học viên mắc lỗi tư duy dịch từng chữ từ tiếng Việt sang tiếng Trung (sai vị trí trạng ngữ thời gian/địa điểm, nhầm 不/没, dùng 是 trước tính từ, thiếu bổ ngữ sau 把, sai lượng từ...), hãy giải thích rõ ở vietnameseTrapVi; nếu câu đã hoàn hảo thì bỏ trống vietnameseTrapVi.",
        "Chỉ ghi vietnameseTrapVi khi thực sự cần sửa câu. Khi đó isNatural phải là false và correctedZh phải thể hiện chính xác cách sửa. Nếu chỉ thiếu mục tiêu, để trống vietnameseTrapVi.",
        `5. Gợi ý thêm 1 cách diễn đạt tự nhiên khác phù hợp từ vựng tối đa ${level >= 6 ? "HSK 7–9" : `HSK ${level + 1}`} ở alternativeZh.`,
      ]
        .filter(Boolean)
        .join("\n");

      let byokInvalid = false;
      for (const modelId of CANDIDATE_MODELS) {
        try {
          const { output } = await generateText({
            model: google(modelId),
            output: Output.object({ schema: sentenceSchema }),
            prompt,
            maxOutputTokens: 1024,
            temperature: 0.25,
            abortSignal: AbortSignal.timeout(9000),
          });
          // Inconsistent feedback is not a grade. Retry within the same quota reservation.
          const content = (s: string) => s.replace(/\s+/gu, "").replace(/[。.!！?？]+$/u, "");
          const changed = content(output.correctedZh) !== content(sentence);
          if (output.isNatural
            ? output.vietnameseTrapVi?.trim() || changed
            : !changed || !/\p{Script=Han}/u.test(output.correctedZh)) {
            continue;
          }
          metric("ai_tutor.requests", 1, { mode, outcome: "gemini_ok" });
          const naturalButOffTarget = output.isNatural && missing.length > 0;
          const correctedZh = output.isNatural ? sentence : output.correctedZh.trim();
          let alternativeZh = output.alternativeZh;
          if (missing.length) {
            // An example for a missed target must actually demonstrate it.
            let pos = 0;
            for (const token of required) {
              const at = alternativeZh?.indexOf(token, pos) ?? -1;
              if (at < 0) {
                alternativeZh = PRESET_TARGETS.find(p => p.target === target)?.sample;
                break;
              }
              pos = at + token.length;
            }
          }
          return Response.json({
            source: "gemini",
            modelUsed: modelId,
            ...output,
            score: missing.length ? Math.min(output.score, SENTENCE_FULL_XP_SCORE - 1) : output.score,
            ...(naturalButOffTarget && {
              praiseVi: `Câu của bạn tự nhiên nhưng chưa dùng “${missing.join("”, “")}” theo yêu cầu của bài.`,
              vietnameseTrapVi: undefined,
            }),
            correctedZh,
            correctedPy: pinyin(correctedZh),
            alternativeZh,
            targetExample: missing.length && alternativeZh ? true : undefined,
            alternativePy: alternativeZh ? pinyin(alternativeZh) : undefined,
            quotaRemaining: reservedRemaining,
          });
        } catch (err) {
          if (byokKey && isAuthKeyError(err)) {
            byokInvalid = true;
            break;
          }
        }
      }

      await refund?.();
      if (byokInvalid) {
        metric("ai_tutor.requests", 1, { mode, outcome: "byok_invalid" });
        return Response.json({ error: "Khóa Gemini cá nhân không hợp lệ hoặc đã hết hạn." }, { status: 401 });
      }

      metric("ai_tutor.requests", 1, { mode, outcome: "gemini_fallback_offline" });
      return Response.json(checkSentenceOffline(input, pinyin));
    }

    // ========== 2. BIÊN – PHIÊN DỊCH VIỆT ↔ TRUNG ==========
    if (mode === "translate") {
      const direction: TranslationDirection = body.direction === "zh2vi" ? "zh2vi" : "vi2zh";
      const sourceText = typeof body.sourceText === "string" ? body.sourceText.trim().slice(0, 600) : "";
      const userTranslation = typeof body.userTranslation === "string" ? body.userTranslation.trim().slice(0, 800) : "";
      const referenceTarget = typeof body.referenceTarget === "string" ? body.referenceTarget.trim().slice(0, 800) : undefined;
      const keywords = Array.isArray(body.keywords)
        ? (body.keywords as unknown[]).filter((k): k is string => typeof k === "string").slice(0, 8)
        : undefined;
      const level = Math.min(7, Math.max(1, Number(body.level) || 5));

      if (!sourceText || !userTranslation) {
        return Response.json({ error: "Vui lòng nhập đủ câu gốc và bản dịch của bạn." }, { status: 400 });
      }

      const input: TranslationInput = { direction, sourceText, userTranslation, referenceTarget, keywords, level };
      if (!apiKey) {
        metric("ai_tutor.requests", 1, { mode, outcome: "offline_no_key" });
        return Response.json(gradeTranslationOffline(input, pinyin));
      }

      let refund: (() => Promise<void>) | undefined;
      let reservedRemaining: number | undefined;
      if (!byokKey) {
        const actor = await resolveActor(request);
        const q = await reserveQuota(actor).catch(() => null);
        if (!q) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_unavailable" });
          return Response.json({ error: "Tạm thời chưa kiểm tra được hạn mức AI." }, { status: 503 });
        }
        refund = q.refund;
        if (!q.allowed) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_exceeded" });
          return Response.json({
            ...gradeTranslationOffline(input, pinyin),
            quotaRemaining: 0,
            noteVi: "Đã hết lượt AI miễn phí hôm nay — hệ thống tự chuyển sang chấm biên dịch nhanh Offline.",
          });
        }
        reservedRemaining = q.remaining;
      }

      const google = createGoogleGenerativeAI({ apiKey });
      const dirDesc =
        direction === "vi2zh"
          ? "Dịch từ TIẾNG VIỆT sang TIẾNG TRUNG GIẢN THỂ (ưu tiên tự nhiên bản xứ, tránh dịch word-by-word)."
          : "Dịch từ TIẾNG TRUNG sang TIẾNG VIỆT (ưu tiên thoát ý, giữ đúng sắc thái văn phong chuyên ngành).";

      const prompt = [
        "Bạn là chuyên gia biên – phiên dịch cao cấp Trung – Việt (HSK 7–9 / C1–C2) trên nền tảng NopoChin.",
        `Hướng dịch: ${dirDesc}`,
        `Cấp độ mục tiêu: ${level === 7 ? "HSK 7–9 (C1–C2)" : `HSK ${level}`}.`,
        `Văn bản gốc: "${sourceText}"`,
        `Bản dịch của học viên: "${userTranslation}"`,
        referenceTarget ? `Bản dịch tham khảo gợi ý (không bắt buộc giống hệt từng chữ): "${referenceTarget}"` : "",
        "Hãy chấm theo 3 trục (thang 0..100): accuracy (độ chính xác nghĩa), fluency (độ tự nhiên ngôn ngữ đích), register (độ khớp văn phong khẩu ngữ/văn viết) và điểm tổng score.",
        "Trả về referenceTarget là bản dịch chuẩn tự nhiên nhất, feedbackVi nhận xét tổng quan, notesVi (2–4 gạch đầu dòng chỉ rõ chỗ dịch sát quá hoặc chọn từ hay), và upgradedTerms (tối đa 4 cặp cụm từ cần nâng cấp).",
      ]
        .filter(Boolean)
        .join("\n");

      let byokInvalid = false;
      for (const modelId of CANDIDATE_MODELS) {
        try {
          const { output } = await generateText({
            model: google(modelId),
            output: Output.object({ schema: translationSchema }),
            prompt,
            maxOutputTokens: 1200,
            temperature: 0.25,
            abortSignal: AbortSignal.timeout(11000),
          });
          metric("ai_tutor.requests", 1, { mode, outcome: "gemini_ok" });
          return Response.json({
            source: "gemini",
            modelUsed: modelId,
            ...output,
            referencePy: direction === "vi2zh" ? pinyin(output.referenceTarget) : undefined,
            quotaRemaining: reservedRemaining,
          });
        } catch (err) {
          if (byokKey && isAuthKeyError(err)) {
            byokInvalid = true;
            break;
          }
        }
      }

      await refund?.();
      if (byokInvalid) {
        metric("ai_tutor.requests", 1, { mode, outcome: "byok_invalid" });
        return Response.json({ error: "Khóa Gemini cá nhân không hợp lệ hoặc đã hết hạn." }, { status: 401 });
      }
      metric("ai_tutor.requests", 1, { mode, outcome: "gemini_fallback_offline" });
      return Response.json(gradeTranslationOffline(input, pinyin));
    }

    // ========== 3. VIẾT LUẬN HSK 4–9 & TÓM TẮT HSK 6 (缩写) ==========
    if (mode === "essay") {
      const taskType: EssayTaskType =
        body.taskType === "hsk6_summary" || body.taskType === "hsk79_essay" ? body.taskType : "hsk45_para";
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 140) : "Bài viết tiếng Trung";
      const promptVi = typeof body.promptVi === "string" ? body.promptVi.trim().slice(0, 400) : "";
      const essay = typeof body.essay === "string" ? body.essay.trim().slice(0, 1600) : "";
      const sourcePassage = typeof body.sourcePassage === "string" ? body.sourcePassage.trim().slice(0, 1600) : undefined;
      const keywords = Array.isArray(body.keywords)
        ? (body.keywords as unknown[]).filter((k): k is string => typeof k === "string").slice(0, 8)
        : undefined;
      const minChars = Number(body.minChars) || 80;
      const maxChars = Number(body.maxChars) || 600;
      const level = Math.min(7, Math.max(4, Number(body.level) || 6));

      if (!essay) {
        return Response.json({ error: "Vui lòng nhập bài viết tiếng Trung cần chấm." }, { status: 400 });
      }

      const input: EssayInput = { taskType, title, promptVi, essay, sourcePassage, keywords, minChars, maxChars, level };
      const hanCharCount = countHanChars(essay);
      const connectorsUsed = countWrittenConnectors(essay);
      const verbatimOverlapPct =
        taskType === "hsk6_summary" && sourcePassage ? computeVerbatimOverlapPct(essay, sourcePassage) : undefined;

      if (!apiKey) {
        metric("ai_tutor.requests", 1, { mode, outcome: "offline_no_key" });
        return Response.json(gradeEssayOffline(input));
      }

      let refund: (() => Promise<void>) | undefined;
      let reservedRemaining: number | undefined;
      if (!byokKey) {
        const actor = await resolveActor(request);
        const q = await reserveQuota(actor).catch(() => null);
        if (!q) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_unavailable" });
          return Response.json({ error: "Tạm thời chưa kiểm tra được hạn mức AI." }, { status: 503 });
        }
        refund = q.refund;
        if (!q.allowed) {
          metric("ai_tutor.requests", 1, { mode, outcome: "quota_exceeded" });
          return Response.json({
            ...gradeEssayOffline(input),
            quotaRemaining: 0,
            noteVi: "Đã hết lượt AI miễn phí hôm nay — hệ thống tự chuyển sang chấm rubric bài viết Offline.",
          });
        }
        reservedRemaining = q.remaining;
      }

      const google = createGoogleGenerativeAI({ apiKey });
      const taskLabel =
        taskType === "hsk6_summary"
          ? "HSK 6 缩写 (Đọc văn bản rồi tóm tắt bằng lời của chính mình, không thêm bình luận ngoài bài, không chép nguyên văn)."
          : taskType === "hsk79_essay"
          ? "HSK 7–9 Nghị luận học thuật C1–C2 (lập luận sắc bén, dùng văn viết 书面语, kết cấu Mở–Thân–Kết rõ ràng)."
          : "HSK 4–5 Đoạn văn ngắn kết hợp đủ các từ khóa cho trước.";

      const prompt = [
        "Bạn là giám khảo chấm thi viết HSK cấp cao (HSK 4–9) cho học viên Việt Nam trên NopoChin.",
        `Dạng bài: ${taskLabel}`,
        `Đề bài: ${title}. ${promptVi}`,
        `Khung độ dài yêu cầu: ${minChars}–${maxChars} chữ Hán (học viên viết ${hanCharCount} chữ Hán).`,
        keywords?.length ? `Từ khóa yêu cầu: ${keywords.join(", ")}` : "",
        sourcePassage ? `Văn bản gốc (HSK 6 缩写): "${sourcePassage}"\nTỷ lệ trùng 4 chữ liên tiếp đo được: ${verbatimOverlapPct ?? 0}%.` : "",
        `Bài viết của học viên:\n"""\n${essay}\n"""`,
        "Hãy chấm thang 0..100 cho 4 tiêu chí: content (nội dung & bám đề), grammar (ngữ pháp & cấu trúc), vocabulary (từ vựng & văn viết 书面语), coherence (mạch lạc & bố cục), và điểm tổng score.",
        "Trả về bằng tiếng Việt: feedbackVi, strengthsVi (2–3 điểm mạnh), issuesVi (2–4 lỗi cụ thể + cách sửa), writtenUpgrades (nâng cấp từ khẩu ngữ lên 书面语 nếu có), và polishedZh là phiên bản biên tập mượt chuẩn bản xứ bằng chữ Hán giản thể giữ đúng ý của học viên.",
      ]
        .filter(Boolean)
        .join("\n");

      let byokInvalid = false;
      for (const modelId of CANDIDATE_MODELS) {
        try {
          const { output } = await generateText({
            model: google(modelId),
            output: Output.object({ schema: essaySchema }),
            prompt,
            maxOutputTokens: 2048,
            temperature: 0.3,
            abortSignal: AbortSignal.timeout(14000),
          });
          metric("ai_tutor.requests", 1, { mode, outcome: "gemini_ok" });
          return Response.json({
            source: "gemini",
            modelUsed: modelId,
            ...output,
            hanCharCount,
            verbatimOverlapPct,
            connectorsUsed,
            quotaRemaining: reservedRemaining,
          });
        } catch (err) {
          if (byokKey && isAuthKeyError(err)) {
            byokInvalid = true;
            break;
          }
        }
      }

      await refund?.();
      if (byokInvalid) {
        metric("ai_tutor.requests", 1, { mode, outcome: "byok_invalid" });
        return Response.json({ error: "Khóa Gemini cá nhân không hợp lệ hoặc đã hết hạn." }, { status: 401 });
      }
      metric("ai_tutor.requests", 1, { mode, outcome: "gemini_fallback_offline" });
      return Response.json(gradeEssayOffline(input));
    }

    // ========== 4. HỘI THOẠI NHẬP VAI (HỖ TRỢ ĐẾN 16 LƯỢT & HSK 7–9) ==========
    const userMessage = typeof body.userMessage === "string" ? body.userMessage.trim().slice(0, 350) : "";
    const scenarioId = typeof body.scenarioId === "string" ? body.scenarioId : "ket-ban";
    const matchedScenario = ROLEPLAY_SCENARIOS.find((s) => s.id === scenarioId) ?? ROLEPLAY_SCENARIOS[0];
    const scenarioTitle = matchedScenario.title;
    const aiPersona = matchedScenario.aiPersona;
    const level = Math.min(7, Math.max(1, Number(body.level) || matchedScenario.level));
    const history: { role: "user" | "assistant"; zh: string }[] = Array.isArray(body.history)
      ? (body.history as unknown[])
          .slice(-16)
          .filter((m): m is { role: "user" | "assistant"; zh: string } => {
            if (!m || typeof m !== "object") return false;
            const rec = m as Record<string, unknown>;
            return (rec.role === "user" || rec.role === "assistant") && typeof rec.zh === "string";
          })
          .map((m) => ({ role: m.role, zh: m.zh.slice(0, 320) }))
      : [];

    if (!userMessage) {
      return Response.json({ error: "Vui lòng nhập lời thoại tiếng Trung." }, { status: 400 });
    }
    const rpInput: RoleplayInput = { scenarioId, scenarioTitle, aiPersona, level, history, userMessage };

    if (!apiKey) {
      metric("ai_tutor.requests", 1, { mode, outcome: "offline_no_key" });
      return Response.json(replyRoleplayOffline(rpInput, pinyin));
    }

    let refund: (() => Promise<void>) | undefined;
    let rpRemaining: number | undefined;
    if (!byokKey) {
      const rpActor = await resolveActor(request);
      const q = await reserveQuota(rpActor).catch(() => null);
      if (!q) {
        metric("ai_tutor.requests", 1, { mode, outcome: "quota_unavailable" });
        return Response.json({ error: "Tạm thời chưa kiểm tra được hạn mức AI." }, { status: 503 });
      }
      refund = q.refund;
      if (!q.allowed) {
        metric("ai_tutor.requests", 1, { mode, outcome: "quota_exceeded" });
        const fb = replyRoleplayOffline(rpInput, pinyin);
        return Response.json({
          ...fb,
          quotaRemaining: 0,
          noteVi: "Đã hết lượt AI miễn phí trong ngày — đang phản hồi ở chế độ Offline.",
        });
      }
      rpRemaining = q.remaining;
    }

    const google = createGoogleGenerativeAI({ apiKey });
    const transcript = history.map((h) => `${h.role === "assistant" ? "AI" : "Học viên"}: ${h.zh}`).join("\n");
    const levelDesc =
      level === 7
        ? "HSK 7–9 (C1–C2 — cho phép dùng văn phong chuyên môn, thành ngữ và câu hỏi phản biện sâu 2–3 câu)"
        : `HSK ${level} (câu ngắn gọn 1–2 câu, tự nhiên, chữ Hán giản thể)`;

    const prompt = [
      `Bạn đang nhập vai: ${aiPersona} trong tình huống "${scenarioTitle}".`,
      `Giới hạn từ vựng & ngữ pháp ở mức ${levelDesc}.`,
      transcript ? `Lịch sử hội thoại gần nhất (${history.length} lượt):\n${transcript}` : "",
      `Học viên vừa nói: "${userMessage}"`,
      "Hãy trả về:",
      "- replyZh: câu đáp lại tự nhiên đúng vai và gợi mở/phản biện để cuộc trò chuyện tiếp tục có chiều sâu.",
      "- replyVi: bản dịch tiếng Việt tự nhiên của replyZh.",
      "- Nếu câu học viên vừa nói có lỗi ngữ pháp hoặc dùng từ chưa tự nhiên, điền câu sửa đúng vào correctionZh và giải thích ngắn gọn bằng tiếng Việt vào correctionVi; nếu câu đã tự nhiên thì để trống.",
    ]
      .filter(Boolean)
      .join("\n");

    let rpByokInvalid = false;
    for (const modelId of CANDIDATE_MODELS) {
      try {
        const { output } = await generateText({
          model: google(modelId),
          output: Output.object({ schema: roleplaySchema }),
          prompt,
          maxOutputTokens: 1000,
          temperature: 0.45,
          abortSignal: AbortSignal.timeout(10000),
        });
        metric("ai_tutor.requests", 1, { mode, outcome: "gemini_ok" });
        return Response.json({
          source: "gemini",
          modelUsed: modelId,
          replyZh: output.replyZh,
          replyPy: pinyin(output.replyZh),
          replyVi: output.replyVi,
          correctionZh: output.correctionZh || undefined,
          correctionVi: output.correctionVi || undefined,
          quotaRemaining: rpRemaining,
        });
      } catch (err) {
        if (byokKey && isAuthKeyError(err)) {
          rpByokInvalid = true;
          break;
        }
      }
    }

    await refund?.();
    if (rpByokInvalid) {
      metric("ai_tutor.requests", 1, { mode, outcome: "byok_invalid" });
      return Response.json({ error: "Khóa Gemini cá nhân không hợp lệ hoặc đã hết hạn." }, { status: 401 });
    }

    metric("ai_tutor.requests", 1, { mode, outcome: "gemini_fallback_offline" });
    return Response.json(replyRoleplayOffline(rpInput, pinyin));
  } finally {
    metric("ai_tutor.duration_ms", Math.round(performance.now() - startedAt), { mode });
  }
}
