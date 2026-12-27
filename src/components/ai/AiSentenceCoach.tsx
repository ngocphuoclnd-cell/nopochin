"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, Volume2, Mic, Square, KeyRound, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import {
  checkSentenceOffline,
  getLocalGeminiKey,
  loadPinyinFn,
  setLocalGeminiKey,
  type SentenceCheckOutput,
} from "@/lib/aiTutor";
import { hasStoredSupabaseSession, loadSupabase } from "@/lib/supabase";
import { speak } from "@/lib/tts";
import { canRecord, recordOnce } from "@/lib/speech";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { useMounted } from "@/lib/useMounted";
import { useProgress } from "@/store/progress";

const PRESET_TARGETS: { label: string; target: string; level: number; sample: string }[] = [
  { label: "HSK 1 · Câu chữ 是", target: "是", level: 1, sample: "我是越南大学生。" },
  { label: "HSK 2 · So sánh 比", target: "比", level: 2, sample: "今天比昨天热一点儿。" },
  { label: "HSK 3 · Câu chữ 把", target: "把", level: 3, sample: "请把那本书放在桌子上。" },
  { label: "HSK 4 · 既然…就…", target: "既然…就…", level: 4, sample: "既然你已经决定了，我们就支持你。" },
  { label: "HSK 5 · 与其…不如…", target: "与其…不如…", level: 5, sample: "与其在家等消息，不如主动去问一下。" },
  { label: "HSK 6 · 固然…但…", target: "固然…但…", level: 6, sample: "经验固然重要，但不断学习更不可缺少。" },
  { label: "HSK 7–9 · 鉴于…", target: "鉴于", level: 7, sample: "鉴于近期市场变化，双方决定调整合作方案。" },
];

export function AiSentenceCoach({
  fixedTarget,
  grammarTitle,
  defaultLevel = 1,
  compact = false,
  initialTarget,
  initialLevel,
}: {
  fixedTarget?: string;
  grammarTitle?: string;
  defaultLevel?: number;
  compact?: boolean;
  initialTarget?: string;
  initialLevel?: number;
}) {
  const mounted = useMounted();
  const [target, setTarget] = useState(fixedTarget ?? initialTarget ?? "");
  const [level, setLevel] = useState(initialLevel ?? defaultLevel);
  const [sentence, setSentence] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [stopFn, setStopFn] = useState<(() => void) | null>(null);
  const [result, setResult] = useState<SentenceCheckOutput | null>(null);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [byokInput, setByokInput] = useState(() => getLocalGeminiKey());
  const [savedByok, setSavedByok] = useState(() => getLocalGeminiKey());
  const [keySavedMsg, setKeySavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const resultRef = useRef<HTMLDivElement>(null);
  const addXp = useProgress((s) => s.addXp);

  useEffect(() => {
    if (result) {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [result]);

  const handleGrade = async () => {
    const clean = commitTrailingPinyin(sentence).trim();
    if (!clean || busy) return;
    if (clean !== sentence) setSentence(clean);
    const cleanTarget = fixedTarget ? fixedTarget.trim() : commitTrailingPinyin(target).trim();
    if (!fixedTarget && cleanTarget !== target) setTarget(cleanTarget);
    setBusy(true);
    setResult(null);
    setErrorMsg("");

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const localKey = getLocalGeminiKey();
      if (localKey) headers["x-user-gemini-key"] = localKey;
      if (hasStoredSupabaseSession()) {
        const sb = await loadSupabase();
        if (sb) {
          const { data } = await sb.auth.getSession();
          if (data.session?.access_token) {
            headers.authorization = `Bearer ${data.session.access_token}`;
          }
        }
      }

      const res = await fetch("/api/ai-tutor/", {
        method: "POST",
        headers,
        body: JSON.stringify({
          mode: "sentence",
          sentence: clean,
          target: cleanTarget || undefined,
          grammarTitle,
          level,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 401 && errData.error) {
          setErrorMsg(errData.error);
          return;
        }
        throw new Error("http_error");
      }
      const json = (await res.json()) as SentenceCheckOutput;
      setResult(json);
      if (json.source === "gemini" && json.score !== null) addXp(json.score >= 80 ? 5 : 2);
    } catch {
      const pyFn = await loadPinyinFn().catch(() => undefined);
      const fb = checkSentenceOffline({
        sentence: clean,
        target: cleanTarget || undefined,
        grammarTitle,
        level,
      }, pyFn);
      setResult(fb);
    } finally {
      setBusy(false);
    }
  };

  const handleDictate = async () => {
    try {
      setRecording(true);
      const { stop, result: recPromise } = await recordOnce(7000, () => setRecording(false));
      setStopFn(() => stop);
      const r = await recPromise;
      if (r.url) URL.revokeObjectURL(r.url);
      if (r.transcript) setSentence((prev) => (prev ? `${prev}${r.transcript}` : r.transcript!));
    } catch {
      setRecording(false);
    }
  };

  const saveByok = () => {
    const clean = byokInput.trim();
    setLocalGeminiKey(clean);
    setSavedByok(clean);
    setErrorMsg("");
    setKeySavedMsg(clean ? "✓ Đã lưu khóa Gemini cá nhân trên trình duyệt này." : "Đã xóa khóa cá nhân.");
  };

  return (
    <section className="card p-5 md:p-6 space-y-4" data-testid="ai-sentence-coach">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
            <Sparkles size={14} /> Trợ lý AI NopoChin · Chấm đặt câu
          </div>
          <h2 className={`${compact ? "text-lg" : "text-xl md:text-2xl"} font-extrabold mt-0.5`}>
            {fixedTarget
              ? `Tự đặt 1 câu với “${fixedTarget}” để AI sửa tự nhiên`
              : "Tự đặt câu tiếng Trung — bắt lỗi dịch từng chữ Việt → Trung"}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => { setShowKeyBox((v) => !v); setKeySavedMsg(""); }}
          className="btn btn-ghost !py-1.5 !px-3 text-xs"
        >
          <KeyRound size={13} /> {mounted && savedByok ? "Khóa riêng: Đang bật" : "Khóa Gemini riêng (tùy chọn)"}
        </button>
      </div>

      {showKeyBox && (
        <div className="rounded-2xl bg-bg border border-border p-3.5 space-y-2 text-xs">
          <div className="font-bold">Khóa Gemini API cá nhân (BYOK — chỉ lưu cục bộ trên máy bạn, không gửi lưu Database)</div>
          <p className="text-muted">
            Mặc định web dùng quota máy chủ NopoChin (miễn phí mỗi ngày). Nếu bạn có khóa riêng từ{" "}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-primary underline">
              Google AI Studio
            </a>
            , dán vào đây để dùng không giới hạn lượt.
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              value={byokInput}
              onChange={(e) => setByokInput(e.target.value)}
              placeholder="AQ... hoặc AIzaSy..."
              className="flex-1 rounded-xl border border-border bg-surface px-3 py-1.5 outline-none focus:border-primary"
            />
            <button type="button" onClick={saveByok} className="btn btn-primary !py-1.5 !px-3 text-xs">Lưu khóa</button>
          </div>
          {keySavedMsg && <div className="text-jade font-semibold">{keySavedMsg}</div>}
        </div>
      )}

      {/* Chọn từ/cấu trúc mục tiêu khi ở trang công cụ độc lập */}
      {!fixedTarget && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {PRESET_TARGETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => { setTarget(p.target); setLevel(p.level); setSentence(p.sample); setResult(null); }}
                className={`pill !px-3 !py-1.5 text-xs ${target === p.target ? "bg-primary text-on-primary" : "bg-bg-soft hover:bg-primary-soft"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-[1fr_164px] gap-2 items-start">
            <ChineseImeInput
              value={target}
              onChange={setTarget}
              enableChinesePunctuation={false}
              compactBar
              candidatesTestId="ai-target-ime-candidates"
              candTestIdPrefix="ai-target-cand-"
              modeToggleTestId="ai-target-ime-mode"
              inputTestId="ai-target-input"
              placeholder="Từ hoặc cấu trúc muốn luyện (để trống để chấm tự do)"
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm han-sans outline-none focus:border-primary"
            />
            <select
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
              aria-label="Cấp độ HSK"
              className="rounded-xl border border-border bg-bg px-3 py-2 text-sm font-semibold whitespace-nowrap outline-none focus:border-primary"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((lv) => (
                <option key={lv} value={lv}>
                  {lv === 7 ? "Trình độ HSK 7–9" : `Trình độ HSK ${lv}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Ô nhập câu tiếng Trung tích hợp bộ gõ Pinyin chuẩn bản xứ */}
      <div className="space-y-2">
        <ChineseImeInput
          multiline
          rows={2}
          value={sentence}
          onChange={setSentence}
          inputTestId="ai-sentence-input"
          candidatesTestId="ai-sentence-ime-candidates"
          candTestIdPrefix="ai-sentence-cand-"
          modeToggleTestId="ai-sentence-ime-mode"
          placeholder={
            fixedTarget
              ? fixedTarget.includes("把")
                ? `Gõ Pinyin không dấu (vd: qingbashufangzaizhuozishang) hoặc chữ Hán có “${fixedTarget}”…`
                : `Gõ Pinyin không dấu hoặc chữ Hán có dùng “${fixedTarget}”…`
              : "Gõ Pinyin không dấu (vd: womingtianqubeijing + Space) hoặc chữ Hán…"
          }
          className="w-full rounded-2xl border-2 border-border focus:border-primary bg-surface p-3.5 text-lg han-sans outline-none resize-none"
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
                  <Mic size={14} /> Đọc bằng giọng nói
                </button>
              )
            )}
          </div>
          <button
            type="button"
            disabled={!sentence.trim() || busy}
            onClick={handleGrade}
            data-testid="ai-sentence-submit"
            className="btn btn-primary !py-2.5 !px-5 text-sm disabled:opacity-45"
          >
            {busy ? <><Loader2 size={16} className="animate-spin" /> Đang phân tích…</> : <><Sparkles size={16} /> Chấm câu ngay</>}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-danger/10 border border-danger/30 px-3.5 py-2.5 text-sm text-danger font-medium">
          {errorMsg}
        </div>
      )}

      {/* Kết quả chấm */}
      {result && (
        <div ref={resultRef} className="rounded-2xl bg-bg border border-border p-4 space-y-3 animate-pop" data-testid="ai-sentence-result">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {result.source === "gemini" && result.score !== null && (
                <span
                  className="text-2xl font-extrabold tabular-nums"
                  style={{ color: result.score >= 80 ? "var(--jade)" : result.score >= 60 ? "var(--gold)" : "var(--danger)" }}
                >
                  {result.score}/100
                </span>
              )}
              <span className={`pill text-xs ${result.source === "gemini" ? "bg-primary text-on-primary" : "bg-gold-soft text-ink"}`}>
                {result.source === "gemini" ? "✨ Chấm bởi Gemini AI" : "Kiểm tra ngoại tuyến"}
              </span>
              {result.quotaRemaining !== undefined && (
                <span className="text-[11px] text-muted">Còn {result.quotaRemaining} lượt AI hôm nay</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => speak(result.correctedZh, { rate: 0.88 })}
              className="btn btn-ghost !py-1 !px-2.5 text-xs"
            >
              <Volume2 size={14} /> Nghe câu
            </button>
          </div>

          <p className="text-sm flex items-start gap-1.5">
            {result.source === "gemini" && <CheckCircle2 size={16} className="text-jade shrink-0 mt-0.5" />}
            <span>{result.praiseVi}</span>
          </p>

          <div className="rounded-xl bg-surface border border-border p-3 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">{result.source === "gemini" ? "Câu chuẩn tự nhiên" : "Câu đối chiếu · Chưa xác minh"}</div>
            <div className="han text-2xl font-bold text-ink">{result.correctedZh}</div>
            <div className="text-xs text-primary font-medium">{result.correctedPy}</div>
            <div className="text-sm text-muted">{result.meaningVi}</div>
          </div>

          {result.vietnameseTrapVi && (
            <div className="rounded-xl bg-gold-soft/70 border border-gold/40 p-3 flex gap-2 text-sm">
              <AlertTriangle size={16} className="text-primary shrink-0 mt-0.5" />
              <div className="han-sans"><b>Điểm cần sửa (bẫy Việt → Trung):</b> {result.vietnameseTrapVi}</div>
            </div>
          )}

          {result.alternativeZh && (
            <div className="rounded-xl bg-jade-soft/45 border border-jade/30 p-3 space-y-0.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-jade">Cách nói tự nhiên khác của người bản xứ</div>
              <div className="flex items-center justify-between gap-2">
                <span className="han text-lg font-bold">{result.alternativeZh}</span>
                <button type="button" onClick={() => speak(result.alternativeZh!, { rate: 0.88 })} className="text-jade hover:opacity-80">
                  <Volume2 size={15} />
                </button>
              </div>
              {result.alternativePy && <div className="text-xs text-muted">{result.alternativePy}</div>}
            </div>
          )}

          {result.noteVi && <div className="text-[11px] text-muted">{result.noteVi}</div>}
        </div>
      )}
    </section>
  );
}
