"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Sparkles,
  Volume2,
  Eye,
  EyeOff,
  Timer,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Mic,
  Square,
} from "lucide-react";
import {
  ESSAY_PROMPTS,
  HIGH_REGISTER_CONNECTORS,
  computeVerbatimOverlapPct,
  countHanChars,
  countWrittenConnectors,
  getLocalGeminiKey,
  gradeEssayOffline,
  type EssayOutput,
  type EssayTaskType,
} from "@/lib/aiTutor";
import { hasStoredSupabaseSession, loadSupabase } from "@/lib/supabase";
import { speak } from "@/lib/tts";
import { canRecord, recordOnce } from "@/lib/speech";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { useDisplayZh } from "@/components/common/Tone";
import { useMounted } from "@/lib/useMounted";
import { useProgress } from "@/store/progress";

const TASK_TABS: { id: EssayTaskType; label: string; desc: string }[] = [
  { id: "hsk45_para", label: "HSK 4–5 · Đoạn 5 từ khóa", desc: "80–150 chữ Hán" },
  { id: "hsk6_summary", label: "HSK 6 · Tóm tắt 缩写", desc: "Đọc 10 phút → Ẩn đề → 200–400 chữ" },
  { id: "hsk79_essay", label: "HSK 7–9 · Nghị luận C1–C2", desc: "350–700 chữ · Văn viết 书面语" },
];

function RubricBar({ label, value }: { label: string; value: number }) {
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

export function AiEssayStudio() {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const [taskType, setTaskType] = useState<EssayTaskType>("hsk79_essay");
  const [promptId, setPromptId] = useState(
    ESSAY_PROMPTS.find((p) => p.taskType === "hsk79_essay")?.id ?? ESSAY_PROMPTS[0].id,
  );
  const [essay, setEssay] = useState("");
  const [hidePassage, setHidePassage] = useState(false);
  const [studySecondsLeft, setStudySecondsLeft] = useState<number | null>(null);
  const [showOutline, setShowOutline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  const [result, setResult] = useState<EssayOutput | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  const promptsByTask = useMemo(
    () => ESSAY_PROMPTS.filter((p) => p.taskType === taskType),
    [taskType],
  );
  const activePrompt = useMemo(
    () => promptsByTask.find((p) => p.id === promptId) ?? promptsByTask[0],
    [promptsByTask, promptId],
  );

  // Đồng hồ đếm ngược 10 phút đọc đề chuẩn thi HSK 6 缩写
  const timerActive = studySecondsLeft !== null;
  useEffect(() => {
    if (!timerActive) return;
    const id = setInterval(() => {
      setStudySecondsLeft((s) => {
        if (s === null) return null;
        if (s <= 1) {
          setHidePassage(true);
          return null;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerActive]);

  const switchTask = (nextTask: EssayTaskType) => {
    setTaskType(nextTask);
    const first = ESSAY_PROMPTS.find((p) => p.taskType === nextTask);
    if (first) setPromptId(first.id);
    setEssay("");
    setResult(null);
    setErrorMsg("");
    setHidePassage(false);
    setStudySecondsLeft(null);
  };

  const selectPrompt = (id: string) => {
    setPromptId(id);
    setEssay("");
    setResult(null);
    setErrorMsg("");
    setHidePassage(false);
    setStudySecondsLeft(null);
  };

  const hanCount = useMemo(() => countHanChars(essay), [essay]);
  const connectors = useMemo(() => countWrittenConnectors(essay), [essay]);
  const highConnectors = useMemo(
    () => connectors.filter((c) => HIGH_REGISTER_CONNECTORS.has(c)),
    [connectors],
  );
  const liveOverlap = useMemo(() => {
    if (activePrompt.taskType !== "hsk6_summary" || !activePrompt.sourcePassage || hanCount < 12) return null;
    return computeVerbatimOverlapPct(essay, activePrompt.sourcePassage);
  }, [activePrompt, essay, hanCount]);

  const handleGrade = async () => {
    const clean = commitTrailingPinyin(essay).trim();
    if (!clean || busy) return;
    if (clean !== essay) setEssay(clean);

    setBusy(true);
    setResult(null);
    setErrorMsg("");

    const payload = {
      mode: "essay" as const,
      taskType: activePrompt.taskType,
      title: activePrompt.title,
      promptVi: activePrompt.promptVi,
      essay: clean,
      sourcePassage: activePrompt.sourcePassage,
      keywords: activePrompt.keywords,
      minChars: activePrompt.minChars,
      maxChars: activePrompt.maxChars,
      level: activePrompt.level,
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
      const out = (await res.json()) as EssayOutput;
      setResult(out);
      if (out.score >= 50) {
        addXp(out.score >= 80 ? 15 : 8);
        logActivity("learn", 2);
      }
    } catch {
      const fb = gradeEssayOffline(payload);
      setResult(fb);
      if (fb.score >= 50) {
        addXp(6);
        logActivity("learn", 1);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDictate = async () => {
    try {
      setRecording(true);
      const { stop, result: recPromise } = await recordOnce(10000, () => setRecording(false));
      setStopFn(() => stop);
      const r = await recPromise;
      if (r.url) URL.revokeObjectURL(r.url);
      if (r.transcript) setEssay((prev) => (prev ? `${prev}${r.transcript}` : r.transcript!));
    } catch {
      setRecording(false);
    }
  };

  const formatTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <section className="card p-5 md:p-6 space-y-5" data-testid="ai-essay-studio">
      <div>
        <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
          <FileText size={14} /> Xưởng Viết luận & Tóm tắt HSK 4–9
        </div>
        <h2 className="text-xl md:text-2xl font-extrabold mt-0.5">
          Luyện viết đoạn 5 từ khóa, HSK 6 缩写 & Nghị luận học thuật C1–C2
        </h2>
      </div>

      {/* Chọn dạng bài */}
      <div className="grid sm:grid-cols-3 gap-2">
        {TASK_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTask(t.id)}
            data-testid={`essay-task-${t.id}`}
            className={`rounded-2xl border-2 p-3 text-left transition ${
              taskType === t.id ? "border-primary bg-primary-soft/45" : "border-border bg-bg hover:border-primary/40"
            }`}
          >
            <div className="font-bold text-sm">{t.label}</div>
            <div className="text-[11px] text-muted mt-0.5">{t.desc}</div>
          </button>
        ))}
      </div>

      {/* Chọn đề trong dạng bài */}
      <div className="flex flex-wrap gap-1.5">
        {promptsByTask.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPrompt(p.id)}
            className={`pill !px-3 !py-1.5 text-xs ${
              activePrompt.id === p.id ? "bg-primary text-on-primary" : "bg-bg-soft hover:bg-primary-soft"
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      {/* Đề bài & Văn bản nguồn (nếu HSK 6 缩写) */}
      <div className="rounded-2xl bg-bg border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-base">{activePrompt.title}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOutline((v) => !v)}
              className="btn btn-ghost !py-1 !px-2.5 text-xs"
            >
              {showOutline ? "Ẩn dàn ý" : "Gợi ý dàn ý"}
            </button>
            {activePrompt.sourcePassage && (
              <>
                <button
                  type="button"
                  onClick={() => { setHidePassage(false); setStudySecondsLeft(600); }}
                  className="btn btn-ghost !py-1 !px-2.5 text-xs"
                >
                  <Timer size={13} /> {studySecondsLeft !== null ? formatTimer(studySecondsLeft) : "Đếm 10 phút đọc"}
                </button>
                <button
                  type="button"
                  onClick={() => setHidePassage((v) => !v)}
                  className="btn btn-ghost !py-1 !px-2.5 text-xs"
                >
                  {hidePassage ? <><Eye size={13} /> Hiện đề đọc</> : <><EyeOff size={13} /> Ẩn đề để viết</>}
                </button>
              </>
            )}
          </div>
        </div>

        <p className="text-sm text-muted leading-relaxed">{activePrompt.promptVi}</p>

        {/* Từ khóa mục tiêu — tự chuyển màu xanh khi đã dùng trong bài */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-muted">Từ khóa:</span>
          {activePrompt.keywords.map((kw) => {
            const used = essay.includes(kw);
            return (
              <span
                key={kw}
                className={`pill text-xs font-bold transition ${
                  used ? "bg-jade-soft text-jade border border-jade/40" : "bg-surface border border-border text-ink"
                }`}
              >
                {used ? "✓ " : ""}{dzh(kw)}
              </span>
            );
          })}
        </div>

        {showOutline && (
          <ol className="rounded-xl bg-surface border border-border p-3 text-xs space-y-1 list-decimal pl-6 text-muted">
            {activePrompt.outlineVi.map((line, i) => <li key={i}>{line}</li>)}
          </ol>
        )}

        {activePrompt.sourcePassage && !hidePassage && (
          <div className="rounded-xl bg-surface border border-border p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Văn bản đọc gốc ({countHanChars(activePrompt.sourcePassage)} chữ Hán)
              </span>
              <button
                type="button"
                onClick={() => speak(activePrompt.sourcePassage!, { rate: 0.92 })}
                className="btn btn-ghost !py-1 !px-2.5 text-xs"
              >
                <Volume2 size={13} /> Nghe văn bản gốc
              </button>
            </div>
            <p className="han text-base md:text-lg leading-loose text-ink">{dzh(activePrompt.sourcePassage)}</p>
          </div>
        )}

        {activePrompt.sourcePassage && hidePassage && (
          <div className="rounded-xl bg-gold-soft/50 border border-gold/40 p-3 text-xs text-ink">
            Đề đọc đang ẩn đúng quy chuẩn phòng thi HSK 6 缩写 — hãy tự diễn đạt lại cốt truyện bằng ngôn từ của bạn!
          </div>
        )}
      </div>

      {/* Khung soạn bài & Bộ đo trực tiếp */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`pill font-bold tabular-nums ${
                hanCount >= activePrompt.minChars && hanCount <= activePrompt.maxChars
                  ? "bg-jade-soft text-jade"
                  : "bg-bg-soft text-ink"
              }`}
              data-testid="essay-han-count"
            >
              Chữ Hán: {hanCount} / {activePrompt.minChars}–{activePrompt.maxChars}
            </span>
            <span className="pill bg-primary-soft text-primary font-bold">
              Liên từ văn viết (书面语): {highConnectors.length}
            </span>
            {liveOverlap !== null && (
              <span
                className={`pill font-bold tabular-nums ${
                  liveOverlap > 35 ? "bg-danger/15 text-danger" : "bg-jade-soft text-jade"
                }`}
                data-testid="essay-overlap-badge"
              >
                Trùng nguyên văn: {liveOverlap}% {liveOverlap > 35 ? "(>35% cần viết lại!)" : "(An toàn)"}
              </span>
            )}
          </div>
          {essay.trim() && (
            <button
              type="button"
              onClick={() => speak(essay, { rate: 0.9 })}
              className="btn btn-ghost !py-1 !px-2.5 text-xs"
            >
              <Volume2 size={13} /> Nghe lại bài viết
            </button>
          )}
        </div>

        <ChineseImeInput
          multiline
          rows={6}
          value={essay}
          onChange={setEssay}
          inputTestId="essay-input"
          candidatesTestId="essay-ime-candidates"
          candTestIdPrefix="essay-cand-"
          modeToggleTestId="essay-ime-mode"
          placeholder="Viết bài bằng tiếng Trung giản thể (hỗ trợ gõ Pinyin không dấu, xuống dòng chia đoạn)…"
          className="w-full rounded-2xl border-2 border-border focus:border-primary bg-surface p-4 text-base md:text-lg leading-relaxed han-sans outline-none resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {mounted && canRecord() && (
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
                  <Mic size={14} /> Đọc chính tả bằng giọng nói
                </button>
              )
            )}
          </div>

          <button
            type="button"
            disabled={!essay.trim() || busy}
            onClick={handleGrade}
            data-testid="essay-submit"
            className="btn btn-primary !py-2.5 !px-5 text-sm disabled:opacity-45"
          >
            {busy ? <><Loader2 size={16} className="animate-spin" /> Đang chấm rubric…</> : <><Sparkles size={16} /> Chấm bài viết ngay</>}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-danger/10 border border-danger/30 px-3.5 py-2.5 text-sm text-danger font-medium">
          {errorMsg}
        </div>
      )}

      {/* Kết quả chấm 4 tiêu chí */}
      {result && (
        <div ref={resultRef} className="rounded-2xl bg-bg border border-border p-4 md:p-5 space-y-4 animate-pop" data-testid="essay-result">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="text-3xl font-extrabold tabular-nums"
                style={{ color: result.score >= 80 ? "var(--jade)" : result.score >= 60 ? "var(--gold)" : "var(--danger)" }}
              >
                {result.score}/100
              </span>
              <span className={`pill text-xs ${result.source === "gemini" ? "bg-primary text-on-primary" : "bg-gold-soft text-ink"}`}>
                {result.source === "gemini" ? "✨ Giám khảo Gemini AI" : "⚡ Chấm Rubric Offline"}
              </span>
              {result.quotaRemaining !== undefined && (
                <span className="text-[11px] text-muted">Còn {result.quotaRemaining} lượt AI hôm nay</span>
              )}
            </div>
            <span className="text-xs text-muted">
              {result.hanCharCount} chữ Hán
              {result.verbatimOverlapPct !== undefined ? ` · Trùng gốc ${result.verbatimOverlapPct}%` : ""}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3">
            <RubricBar label="Nội dung & bám đề" value={result.content} />
            <RubricBar label="Ngữ pháp" value={result.grammar} />
            <RubricBar label="Từ vựng & 书面语" value={result.vocabulary} />
            <RubricBar label="Mạch lạc & bố cục" value={result.coherence} />
          </div>

          <p className="text-sm font-medium">{result.feedbackVi}</p>

          <div className="grid md:grid-cols-2 gap-3">
            {result.strengthsVi.length > 0 && (
              <div className="rounded-xl bg-jade-soft/35 border border-jade/30 p-3.5 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-jade flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Điểm mạnh
                </div>
                <ul className="space-y-1 text-sm list-disc pl-4">
                  {result.strengthsVi.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            )}

            {result.issuesVi.length > 0 && (
              <div className="rounded-xl bg-gold-soft/65 border border-gold/40 p-3.5 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                  <AlertTriangle size={14} /> Điểm cần cải thiện
                </div>
                <ul className="space-y-1 text-sm list-disc pl-4">
                  {result.issuesVi.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            )}
          </div>

          {result.writtenUpgrades && result.writtenUpgrades.length > 0 && (
            <div className="rounded-xl bg-surface border border-border p-3.5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-primary">
                Nâng cấp văn phong Khẩu ngữ → Văn viết (书面语)
              </div>
              <div className="space-y-1.5 text-sm">
                {result.writtenUpgrades.map((u, idx) => (
                  <div key={idx} className="flex flex-wrap items-baseline gap-1.5">
                    <span className="pill bg-bg-soft text-xs">{u.spoken}</span>
                    <span>→</span>
                    <span className="pill bg-primary-soft text-primary font-bold text-xs">{u.written}</span>
                    <span className="text-xs text-muted">{u.noteVi}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.polishedZh && (
            <div className="rounded-xl bg-surface border border-border p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-jade">
                  Phiên bản biên tập mượt chuẩn C1–C2
                </div>
                <button
                  type="button"
                  onClick={() => speak(result.polishedZh!, { rate: 0.9 })}
                  className="btn btn-ghost !py-1 !px-2.5 text-xs"
                >
                  <Volume2 size={13} /> Nghe bản mẫu
                </button>
              </div>
              <p className="han text-base md:text-lg leading-loose whitespace-pre-line text-ink">
                {dzh(result.polishedZh)}
              </p>
            </div>
          )}

          {result.noteVi && <div className="text-[11px] text-muted">{result.noteVi}</div>}
        </div>
      )}
    </section>
  );
}
