"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Sparkles, Volume2, Mic, Square, Lightbulb, CheckCircle2, Loader2 } from "lucide-react";
import {
  TRANSLATION_PROMPTS,
  getLocalGeminiKey,
  gradeTranslationOffline,
  loadPinyinFn,
  type TranslationDirection,
  type TranslationOutput,
} from "@/lib/aiTutor";
import { hasStoredSupabaseSession, loadSupabase } from "@/lib/supabase";
import { speak } from "@/lib/tts";
import { canRecord, recordOnce } from "@/lib/speech";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { useDisplayZh } from "@/components/common/Tone";
import { levelLabel } from "@/lib/levels";
import { useMounted } from "@/lib/useMounted";
import { useProgress } from "@/store/progress";

function ScoreBar({ label, value }: { label: string; value: number }) {
  const color = value >= 80 ? "var(--jade)" : value >= 60 ? "var(--gold)" : "var(--danger)";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted font-medium">{label}</span>
        <span className="font-extrabold tabular-nums" style={{ color }}>{value}/100</span>
      </div>
      <div className="h-1.5 rounded-full bg-bg-soft overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

export function AiTranslationCoach({
  initialDir,
  initialSource,
  initialRef,
  initialLevel,
}: {
  initialDir?: TranslationDirection;
  initialSource?: string;
  initialRef?: string;
  initialLevel?: number;
} = {}) {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const hasInitialSource = !!(initialSource && initialSource.trim().length > 0);
  const [direction, setDirection] = useState<TranslationDirection>(initialDir ?? (hasInitialSource ? "zh2vi" : "vi2zh"));
  const [customMode, setCustomMode] = useState(hasInitialSource);
  const [promptId, setPromptId] = useState(TRANSLATION_PROMPTS[0].id);
  const [customSource, setCustomSource] = useState(initialSource?.trim() ?? "");
  const [customRef] = useState(initialRef?.trim() ?? "");
  const [customLevel, setCustomLevel] = useState(initialLevel ? Math.min(7, Math.max(3, initialLevel)) : 5);
  const [userTrans, setUserTrans] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  const [result, setResult] = useState<TranslationOutput | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  const filteredPrompts = useMemo(
    () => TRANSLATION_PROMPTS.filter((p) => p.direction === direction),
    [direction],
  );

  const activePrompt = useMemo(
    () => filteredPrompts.find((p) => p.id === promptId) ?? filteredPrompts[0],
    [filteredPrompts, promptId],
  );

  const switchDirection = (nextDir: TranslationDirection) => {
    setDirection(nextDir);
    const first = TRANSLATION_PROMPTS.find((p) => p.direction === nextDir);
    if (first) setPromptId(first.id);
    setUserTrans("");
    setResult(null);
    setErrorMsg("");
    setShowHint(false);
  };

  const selectPrompt = (id: string) => {
    setCustomMode(false);
    setPromptId(id);
    setUserTrans("");
    setResult(null);
    setErrorMsg("");
    setShowHint(false);
  };

  const sourceText = customMode ? customSource.trim() : activePrompt.sourceText;
  const level = customMode ? customLevel : activePrompt.level;

  const handleGrade = async () => {
    const cleanTrans =
      direction === "vi2zh" ? commitTrailingPinyin(userTrans).trim() : userTrans.trim();
    if (!sourceText || !cleanTrans || busy) return;
    if (cleanTrans !== userTrans) setUserTrans(cleanTrans);

    setBusy(true);
    setResult(null);
    setErrorMsg("");

    const payload = {
      mode: "translate" as const,
      direction,
      sourceText,
      userTranslation: cleanTrans,
      referenceTarget: customMode ? (customRef || undefined) : activePrompt.referenceTarget,
      keywords: customMode ? undefined : activePrompt.keywords,
      level,
    };

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const localKey = getLocalGeminiKey();
      if (localKey) headers["x-user-gemini-key"] = localKey;
      if (hasStoredSupabaseSession()) {
        const sb = await loadSupabase();
        if (sb) {
          const { data } = await sb.auth.getSession();
          if (data.session?.access_token) headers.authorization = `Bearer ${data.session.access_token}`;
        }
      }

      const res = await fetch("/api/ai-tutor/", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401 && errData.error) {
          setErrorMsg(errData.error);
          return;
        }
        throw new Error("http_error");
      }
      const out = (await res.json()) as TranslationOutput;
      setResult(out);
      if (out.source === "gemini" && out.score !== null && out.score >= 50) {
        addXp(out.score >= 80 ? 8 : 4);
        logActivity("translation", 1);
      }
    } catch {
      const pyFn = await loadPinyinFn().catch(() => undefined);
      const fb = gradeTranslationOffline(payload, pyFn);
      setResult(fb);
    } finally {
      setBusy(false);
    }
  };

  const handleDictate = async () => {
    try {
      setRecording(true);
      const { stop, result: recPromise } = await recordOnce(8000, () => setRecording(false));
      setStopFn(() => stop);
      const r = await recPromise;
      if (r.url) URL.revokeObjectURL(r.url);
      if (r.transcript) setUserTrans((prev) => (prev ? `${prev}${r.transcript}` : r.transcript!));
    } catch {
      setRecording(false);
    }
  };

  return (
    <section className="card p-5 md:p-6 space-y-5" data-testid="ai-translation-coach">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
            <ArrowLeftRight size={14} /> Xưởng Biên – Phiên dịch song ngữ HSK 3–9
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold mt-0.5">
            Luyện dịch thoát ý Việt ↔ Trung · Chấm 3 trục chuyên sâu
          </h2>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-bg border border-border">
          <button
            type="button"
            onClick={() => switchDirection("vi2zh")}
            data-testid="translate-dir-vi2zh"
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              direction === "vi2zh" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
            }`}
          >
            Việt → Trung
          </button>
          <button
            type="button"
            onClick={() => switchDirection("zh2vi")}
            data-testid="translate-dir-zh2vi"
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              direction === "zh2vi" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
            }`}
          >
            Trung → Việt
          </button>
        </div>
      </div>

      {/* Chọn đề mẫu hoặc tự nhập */}
      <div className="flex flex-wrap gap-1.5">
        {filteredPrompts.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPrompt(p.id)}
            className={`pill !px-3 !py-1.5 text-xs ${
              !customMode && activePrompt.id === p.id
                ? "bg-primary text-on-primary"
                : "bg-bg-soft hover:bg-primary-soft"
            }`}
          >
            {levelLabel(p.level)} · {p.domain}
          </button>
        ))}
        <button
          type="button"
          onClick={() => { setCustomMode((v) => !v); setResult(null); }}
          className={`pill !px-3 !py-1.5 text-xs ${
            customMode ? "bg-jade text-white" : "border border-border bg-surface hover:border-primary/40"
          }`}
        >
          + Tự dán câu cần dịch
        </button>
      </div>

      {/* Khung văn bản nguồn */}
      {customMode ? (
        <div className="space-y-2 rounded-2xl bg-bg border border-border p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              {direction === "vi2zh" ? "Câu tiếng Việt gốc" : "Câu tiếng Trung gốc"}
            </span>
            <select
              value={customLevel}
              onChange={(e) => setCustomLevel(Number(e.target.value))}
              aria-label="Cấp độ mục tiêu biên dịch"
              className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-bold"
            >
              {[3, 4, 5, 6, 7].map((lv) => <option key={lv} value={lv}>{levelLabel(lv)}</option>)}
            </select>
          </div>
          <textarea
            rows={2}
            value={customSource}
            onChange={(e) => setCustomSource(e.target.value)}
            placeholder={
              direction === "vi2zh"
                ? "Dán 1–2 câu tiếng Việt bạn muốn luyện dịch sang tiếng Trung…"
                : "Dán 1–2 câu tiếng Trung (báo chí, hợp đồng, email…) bạn muốn dịch sang tiếng Việt…"
            }
            className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none focus:border-primary resize-none"
          />
        </div>
      ) : (
        <div className="rounded-2xl bg-bg border border-border p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pill bg-primary-soft text-primary text-xs">
              {levelLabel(activePrompt.level)} · {activePrompt.domain}
            </span>
            <div className="flex items-center gap-2">
              {direction === "zh2vi" && (
                <button
                  type="button"
                  onClick={() => speak(activePrompt.sourceText, { rate: 0.9 })}
                  className="btn btn-ghost !py-1 !px-2.5 text-xs"
                >
                  <Volume2 size={14} /> Nghe câu gốc
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="btn btn-ghost !py-1 !px-2.5 text-xs"
              >
                <Lightbulb size={14} /> {showHint ? "Ẩn gợi ý" : "Gợi ý cấu trúc"}
              </button>
            </div>
          </div>

          <p className={direction === "zh2vi" ? "han text-xl md:text-2xl leading-relaxed text-ink" : "text-base md:text-lg font-semibold leading-relaxed text-ink"}>
            {direction === "zh2vi" ? dzh(activePrompt.sourceText) : activePrompt.sourceText}
          </p>

          {showHint && (
            <div className="rounded-xl bg-gold-soft/65 border border-gold/35 p-3 text-xs space-y-1.5">
              <div><b>💡 Mẹo chuyển ngữ:</b> {activePrompt.hintVi}</div>
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-muted">Từ khóa gợi ý:</span>
                {activePrompt.keywords.map((kw) => (
                  <span key={kw} className="pill bg-surface border border-border text-xs font-bold">{kw}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Ô nhập bản dịch của người học */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-muted">
          {direction === "vi2zh"
            ? "Bản dịch tiếng Trung của bạn (gõ Pinyin không dấu hoặc chữ Hán)"
            : "Bản dịch tiếng Việt của bạn"}
        </div>

        {direction === "vi2zh" ? (
          <ChineseImeInput
            multiline
            rows={3}
            value={userTrans}
            onChange={setUserTrans}
            inputTestId="translate-input"
            candidatesTestId="translate-ime-candidates"
            candTestIdPrefix="translate-cand-"
            modeToggleTestId="translate-ime-mode"
            placeholder="Gõ Pinyin không dấu (vd: zuowanwobanabenshufangzai...) hoặc dán chữ Hán…"
            className="w-full rounded-2xl border-2 border-border focus:border-primary bg-surface p-3.5 text-lg han-sans outline-none resize-none"
          />
        ) : (
          <textarea
            rows={3}
            value={userTrans}
            onChange={(e) => setUserTrans(e.target.value)}
            data-testid="translate-input"
            placeholder="Nhập bản dịch tiếng Việt tự nhiên, thoát ý…"
            className="w-full rounded-2xl border-2 border-border focus:border-primary bg-surface p-3.5 text-base outline-none resize-none"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {direction === "vi2zh" && mounted && canRecord() && (
              recording ? (
                <button
                  type="button"
                  onClick={() => stopFn?.()}
                  className="btn bg-danger text-white !py-2 !px-3.5 text-xs animate-pulse"
                >
                  <Square size={14} /> Dừng thu
                </button>
              ) : (
                <button type="button" onClick={handleDictate} className="btn btn-ghost !py-2 !px-3.5 text-xs">
                  <Mic size={14} /> Đọc bản dịch (phiên dịch nói)
                </button>
              )
            )}
          </div>
          <button
            type="button"
            disabled={!sourceText || !userTrans.trim() || busy}
            onClick={handleGrade}
            data-testid="translate-submit"
            className="btn btn-primary !py-2.5 !px-5 text-sm disabled:opacity-45"
          >
            {busy ? <><Loader2 size={16} className="animate-spin" /> Đang chấm dịch…</> : <><Sparkles size={16} /> Chấm bản dịch</>}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-danger/10 border border-danger/30 px-3.5 py-2.5 text-sm text-danger font-medium">
          {errorMsg}
        </div>
      )}

      {/* Kết quả chấm biên dịch */}
      {result && (
        <div ref={resultRef} className="rounded-2xl bg-bg border border-border p-4 md:p-5 space-y-4 animate-pop" data-testid="translate-result">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {result.source === "gemini" && result.score !== null && (
                <span
                  className="text-3xl font-extrabold tabular-nums"
                  style={{ color: result.score >= 80 ? "var(--jade)" : result.score >= 60 ? "var(--gold)" : "var(--danger)" }}
                >
                  {result.score}/100
                </span>
              )}
              <span className={`pill text-xs ${result.source === "gemini" ? "bg-primary text-on-primary" : "bg-gold-soft text-ink"}`}>
                {result.source === "gemini" ? "✨ Chấm bởi Gemini AI" : "⚡ Đối chiếu nhanh Offline"}
              </span>
              {result.quotaRemaining !== undefined && (
                <span className="text-[11px] text-muted">Còn {result.quotaRemaining} lượt AI hôm nay</span>
              )}
            </div>
            {direction === "vi2zh" && result.referenceTarget && (
              <button
                type="button"
                onClick={() => speak(result.referenceTarget, { rate: 0.9 })}
                className="btn btn-ghost !py-1 !px-2.5 text-xs"
              >
                <Volume2 size={14} /> Nghe bản dịch mẫu
              </button>
            )}
          </div>

          {result.source === "gemini" && result.accuracy !== null && result.fluency !== null && result.register !== null && (
            <div className="grid sm:grid-cols-3 gap-3">
              <ScoreBar label="Độ chính xác nghĩa" value={result.accuracy} />
              <ScoreBar label="Độ tự nhiên ngôn ngữ đích" value={result.fluency} />
              <ScoreBar label="Sắc thái & văn phong" value={result.register} />
            </div>
          )}

          <p className="text-sm flex items-start gap-2">
            {result.source === "gemini" && <CheckCircle2 size={16} className="text-jade shrink-0 mt-0.5" />}
            <span>{result.feedbackVi}</span>
          </p>

          {result.referenceTarget && (
            <div className="rounded-xl bg-surface border border-border p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Bản dịch tham khảo</div>
              <div className={direction === "vi2zh" ? "han text-xl font-bold text-ink" : "text-base font-semibold text-ink"}>
                {direction === "vi2zh" ? dzh(result.referenceTarget) : result.referenceTarget}
              </div>
              {result.referencePy && <div className="text-xs text-primary font-medium">{result.referencePy}</div>}
            </div>
          )}

          {result.notesVi.length > 0 && (
            <ul className="space-y-1.5 text-sm text-ink list-disc pl-5">
              {result.notesVi.map((n, idx) => <li key={idx}>{n}</li>)}
            </ul>
          )}

          {result.upgradedTerms && result.upgradedTerms.length > 0 && (
            <div className="rounded-xl bg-jade-soft/40 border border-jade/30 p-3.5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-jade">Nâng cấp cụm từ tự nhiên / chuyên ngành hơn</div>
              <div className="space-y-1.5 text-sm">
                {result.upgradedTerms.map((u, idx) => (
                  <div key={idx} className="flex flex-wrap items-baseline gap-1.5">
                    <span className="line-through text-muted">{u.from}</span>
                    <span>→</span>
                    <span className="font-bold text-primary">{u.to}</span>
                    <span className="text-xs text-muted">({u.noteVi})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.noteVi && <div className="text-[11px] text-muted">{result.noteVi}</div>}
        </div>
      )}
    </section>
  );
}
