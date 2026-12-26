"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, Activity } from "lucide-react";
import {
  SANDHI_PHRASES,
  buildPhraseReferencePath,
  detectPitchHz,
  evaluatePhraseContour,
  evaluateToneContour,
  type PhrasePitchResult,
  type PitchResult,
} from "@/lib/pitch";
import { playPinyinSyllable } from "@/lib/pinyinAudio";
import { speak } from "@/lib/tts";
import { numToMark } from "@/lib/pinyin";
import { canRecord } from "@/lib/speech";
import { useMounted } from "@/lib/useMounted";
import { useProgress } from "@/store/progress";

const SAMPLE_SYLLABLES: { key: string; tones: [string, string, string, string] }[] = [
  { key: "ma", tones: ["妈", "麻", "马", "骂"] },
  { key: "ba", tones: ["八", "拔", "把", "爸"] },
  { key: "shi", tones: ["师", "十", "使", "是"] },
  { key: "yi", tones: ["一", "姨", "以", "意"] },
];

const REF_PATHS: Record<1 | 2 | 3 | 4, [number, number][]> = {
  1: [[0, 4.8], [1, 4.8]],
  2: [[0, 2.6], [1, 4.9]],
  3: [[0, 2.4], [0.48, 1.1], [1, 3.8]],
  4: [[0, 4.9], [1, 1.1]],
};

export function PitchRecorder() {
  const mounted = useMounted();
  const [mode, setMode] = useState<"single" | "sandhi">("single");
  const [sylIdx, setSylIdx] = useState(0);
  const [tone, setTone] = useState<1 | 2 | 3 | 4>(1);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState<PitchResult | null>(null);
  const [phraseResult, setPhraseResult] = useState<PhrasePitchResult | null>(null);
  const [err, setErr] = useState("");
  const cleanupRef = useRef<() => void>(() => {});
  const stopRef = useRef<() => void>(() => {});
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  useEffect(() => () => cleanupRef.current(), []);

  const currentSyl = SAMPLE_SYLLABLES[sylIdx];
  const currentHz = currentSyl.tones[tone - 1];
  const markedPy = numToMark(`${currentSyl.key}${tone}`);
  const currentPhrase = SANDHI_PHRASES[phraseIdx];

  const switchMode = (next: "single" | "sandhi") => {
    cleanupRef.current();
    setRecording(false);
    setMode(next);
    setResult(null);
    setPhraseResult(null);
    setErr("");
  };

  const startCapture = async () => {
    setErr("");
    setResult(null);
    setPhraseResult(null);
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frames: (number | null)[] = [];
    const activeMode = mode;
    const activeTone = tone;
    const activeSpokenTones = currentPhrase.spokenTones;

    let finished = false;
    const stopHardware = () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
    };

    const abortOnUnmount = () => {
      if (finished) return;
      finished = true;
      stopHardware();
      cleanupRef.current = () => {};
    };

    const finish = () => {
      if (finished) return;
      finished = true;
      stopHardware();
      cleanupRef.current = () => {};
      setRecording(false);
      if (activeMode === "single") {
        const res = evaluateToneContour(activeTone, frames);
        setResult(res);
        if (res.points.length >= 4) {
          logActivity("pron", 1);
          addXp(res.score >= 80 ? 4 : 2);
        }
      } else {
        const res = evaluatePhraseContour(activeSpokenTones, frames);
        setPhraseResult(res);
        if (res.points.length >= 4) {
          logActivity("pron", 2);
          addXp(res.score >= 80 ? 6 : 3);
        }
      }
    };

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("no-media-devices");
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
      if (ctx.state === "suspended") await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      setRecording(true);

      let lastSampleAt = 0;
      const sampleRate = ctx.sampleRate;
      const loop = (ts: number) => {
        if (ts - lastSampleAt >= 32) {
          lastSampleAt = ts;
          analyser.getFloatTimeDomainData(buf);
          frames.push(detectPitchHz(buf, sampleRate));
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      timer = setTimeout(finish, activeMode === "sandhi" ? 3200 : 2400);
      stopRef.current = finish;
      cleanupRef.current = abortOnUnmount;
    } catch {
      stopHardware();
      cleanupRef.current = () => {};
      setRecording(false);
      setErr("Không mở được micro. Hãy cấp quyền micro cho trình duyệt để đo cao độ giọng.");
    }
  };

  const W = 360;
  const H = 156;
  const padX = 28;
  const padY = 16;
  const toX = (t: number) => padX + t * (W - padX * 2);
  const toY = (chao: number) => padY + ((5 - chao) / 4) * (H - padY * 2);
  const toPath = (pts: [number, number][]) =>
    pts.map(([t, y], idx) => `${idx === 0 ? "M" : "L"}${toX(t).toFixed(1)},${toY(y).toFixed(1)}`).join(" ");

  const refPathPoints = mode === "single" ? REF_PATHS[tone] : buildPhraseReferencePath(currentPhrase.spokenTones);
  const userPoints = mode === "single" ? result?.points ?? [] : phraseResult?.points ?? [];
  const phraseChars = [...currentPhrase.zh];

  return (
    <section className="card p-5 md:p-6 space-y-4" data-testid="pitch-recorder">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
            <Activity size={14} /> Phòng đo cao độ giọng thật · 5 mức cao–thấp (thang Chao)
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold mt-0.5">
            {mode === "single"
              ? "So đường lên xuống giọng bạn với đường chuẩn 4 thanh"
              : "Luyện biến điệu liền thanh 2–3 âm tiết (Sandhi)"}
          </h2>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-bg border border-border">
          <button
            type="button"
            onClick={() => switchMode("single")}
            data-testid="pitch-mode-single"
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              mode === "single" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
            }`}
          >
            Âm đơn 4 thanh
          </button>
          <button
            type="button"
            onClick={() => switchMode("sandhi")}
            data-testid="pitch-mode-sandhi"
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              mode === "sandhi" ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
            }`}
          >
            Cụm biến điệu 2–3 chữ
          </button>
        </div>
      </div>

      {mode === "single" ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_SYLLABLES.map((s, idx) => (
              <button
                key={s.key}
                type="button"
                onClick={() => { setSylIdx(idx); setResult(null); }}
                className={`pill !px-3 !py-1 text-xs font-bold ${sylIdx === idx ? "bg-ink text-bg dark:bg-primary dark:text-on-primary" : "bg-bg-soft"}`}
              >
                {s.key}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([1, 2, 3, 4] as const).map((t) => {
              const py = numToMark(`${currentSyl.key}${t}`);
              const hz = currentSyl.tones[t - 1];
              const active = tone === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTone(t); setResult(null); playPinyinSyllable(currentSyl.key, t, hz, 0.88); }}
                  className={`rounded-2xl border-2 p-3 text-left transition ${active ? "border-primary bg-primary-soft/50" : "border-border hover:border-primary/40"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-2xl font-extrabold t${t}`}>{py}</span>
                    <span className="han text-xl text-muted">{hz}</span>
                  </div>
                  <div className="text-[11px] text-muted mt-0.5">Thanh {t}</div>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-3" data-testid="pitch-sandhi-panel">
          <div className="flex flex-wrap gap-1.5">
            {SANDHI_PHRASES.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPhraseIdx(idx);
                  setPhraseResult(null);
                  speak(p.zh, { rate: 0.78 });
                }}
                className={`pill !px-3 !py-1.5 text-xs ${
                  phraseIdx === idx ? "bg-primary text-on-primary" : "bg-bg-soft hover:bg-primary-soft"
                }`}
              >
                <span className="han font-bold">{p.zh}</span> · {p.meaningVi}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-bg border border-border p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="han text-3xl font-extrabold">{currentPhrase.zh}</span>
                <span className="text-xs text-muted line-through">{currentPhrase.rawPy}</span>
                <span className="text-sm font-extrabold text-primary">→ {currentPhrase.spokenPy}</span>
              </div>
              <p className="text-xs text-muted mt-1">{currentPhrase.ruleVi}</p>
            </div>
          </div>
        </div>
      )}

      {/* Biểu đồ SVG đường mẫu vs đường giọng người học */}
      <div className="grid md:grid-cols-[1.15fr_1fr] gap-4 items-center">
        <div className="rounded-2xl bg-bg border border-border p-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Biểu đồ cao độ 5 bậc Chao">
            {[1, 2, 3, 4, 5].map((lv) => (
              <g key={lv}>
                <line x1={padX} x2={W - padX} y1={toY(lv)} y2={toY(lv)} stroke="var(--border)" strokeDasharray="3 3" />
                <text x={8} y={toY(lv) + 3.5} fontSize="10" fill="var(--muted)" fontWeight="700">{lv}</text>
              </g>
            ))}
            {/* Vạch phân ranh giới âm tiết khi ở chế độ cụm biến điệu */}
            {mode === "sandhi" &&
              phraseChars.map((ch, idx) => {
                const segW = 1 / phraseChars.length;
                const midX = toX((idx + 0.5) * segW);
                return (
                  <g key={idx}>
                    {idx > 0 && (
                      <line
                        x1={toX(idx * segW)}
                        x2={toX(idx * segW)}
                        y1={padY}
                        y2={H - padY}
                        stroke="var(--border)"
                        strokeWidth="1.5"
                      />
                    )}
                    <text x={midX} y={H - 2} textAnchor="middle" fontSize="11" fill="var(--muted)" fontWeight="700">
                      {ch} ({currentPhrase.spokenTones[idx] === 5 ? "nhẹ" : `T${currentPhrase.spokenTones[idx]}`})
                    </text>
                  </g>
                );
              })}

            {/* Đường chuẩn chấm đứt */}
            <path
              d={toPath(refPathPoints)}
              fill="none"
              stroke={mode === "single" ? `var(--tone${tone})` : "var(--primary)"}
              strokeWidth="4"
              strokeDasharray="6 5"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Đường cao độ giọng thật */}
            {userPoints.length >= 2 && (
              <path
                d={toPath(userPoints)}
                fill="none"
                stroke="var(--jade)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-muted mt-1">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-primary inline-block" />
              {mode === "single" ? `Đường chuẩn Thanh ${tone}` : `Đường chuẩn biến điệu (${currentPhrase.zh})`}
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-4 h-1 rounded bg-jade inline-block" /> Đường giọng của bạn
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                mode === "single"
                  ? playPinyinSyllable(currentSyl.key, tone, currentHz, 0.85)
                  : speak(currentPhrase.zh, { rate: 0.78 })
              }
              className="btn btn-ghost !py-2.5 !px-4 text-sm"
            >
              <Volume2 size={16} /> 1. Nghe mẫu ({mode === "single" ? `${markedPy} · ${currentHz}` : currentPhrase.zh})
            </button>
            {mounted && canRecord() ? (
              recording ? (
                <button
                  type="button"
                  onClick={() => stopRef.current()}
                  className="btn bg-danger text-white !py-2.5 !px-4 text-sm animate-pulse"
                >
                  <Square size={16} /> Đang đo… Bấm để dừng
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCapture}
                  data-testid="pitch-record-btn"
                  className="btn btn-primary !py-2.5 !px-4 text-sm"
                >
                  <Mic size={16} /> 2. Thu giọng & đo ({mode === "sandhi" ? "3.2s" : "2.4s"})
                </button>
              )
            ) : (
              mounted && <span className="text-xs text-muted">Trình duyệt này chưa hỗ trợ thu âm Web Audio.</span>
            )}
          </div>

          {err && (
            <div role="alert" className="rounded-xl bg-danger-soft/70 border border-danger/30 px-3 py-2 text-xs font-medium text-danger animate-pop">
              {err}
            </div>
          )}

          {mode === "single" && result ? (
            <div className="rounded-2xl bg-bg border border-border p-3.5 space-y-1.5 animate-pop">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">Độ khớp đường thanh điệu</span>
                <span
                  className="text-2xl font-extrabold tabular-nums"
                  style={{ color: result.score >= 80 ? "var(--jade)" : result.score >= 55 ? "var(--gold)" : "var(--danger)" }}
                >
                  {result.score}%
                </span>
              </div>
              {result.detectedTone && (
                <div className="text-xs text-muted">
                  Nhận diện hình dáng: <b>Thanh {result.detectedTone}</b>
                  {result.meanHz > 0 && ` · Tần số giọng TB: ${result.meanHz} Hz`}
                </div>
              )}
              <p className="text-sm">{result.feedbackVi}</p>
            </div>
          ) : mode === "sandhi" && phraseResult ? (
            <div className="rounded-2xl bg-bg border border-border p-3.5 space-y-2 animate-pop">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">Độ khớp cụm biến điệu</span>
                <span
                  className="text-2xl font-extrabold tabular-nums"
                  style={{ color: phraseResult.score >= 80 ? "var(--jade)" : phraseResult.score >= 55 ? "var(--gold)" : "var(--danger)" }}
                >
                  {phraseResult.score}%
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {phraseResult.segments.map((seg) => (
                  <span
                    key={seg.index}
                    className={`pill text-xs font-bold ${
                      seg.ok ? "bg-jade-soft text-jade" : "bg-gold-soft text-ink"
                    }`}
                  >
                    {phraseChars[seg.index] ?? `#${seg.index + 1}`}: {seg.score}%
                  </span>
                ))}
              </div>
              <p className="text-sm">{phraseResult.feedbackVi}</p>
            </div>
          ) : (
            <p className="text-xs text-muted leading-relaxed">
              {mode === "single" ? (
                <>
                  Bấm <b>Nghe mẫu</b> rồi bấm <b>Thu giọng & đo</b> và phát âm rõ một âm tiết{" "}
                  <b>{markedPy} ({currentHz})</b>. Hệ thống xử lý sóng âm trực tiếp trên trình duyệt (0% tải khi nghỉ, hoạt động cả khi mất mạng).
                </>
              ) : (
                <>
                  Bấm <b>Nghe mẫu</b> rồi đọc liền mạch cả cụm <b>{currentPhrase.zh}</b> theo đúng quy tắc biến điệu{" "}
                  <b>{currentPhrase.spokenPy}</b>. Hệ thống tự tách từng âm tiết trên biểu đồ để chấm độ mượt khi nối thanh.
                </>
              )}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
