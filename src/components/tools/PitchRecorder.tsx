"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, Activity } from "lucide-react";
import { detectPitchHz, evaluateToneContour, type PitchResult } from "@/lib/pitch";
import { playPinyinSyllable } from "@/lib/pinyinAudio";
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
  const [sylIdx, setSylIdx] = useState(0);
  const [tone, setTone] = useState<1 | 2 | 3 | 4>(1);
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState<PitchResult | null>(null);
  const [err, setErr] = useState("");
  const cleanupRef = useRef<() => void>(() => {});
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  useEffect(() => () => cleanupRef.current(), []);

  const currentSyl = SAMPLE_SYLLABLES[sylIdx];
  const currentHz = currentSyl.tones[tone - 1];
  const markedPy = numToMark(`${currentSyl.key}${tone}`);

  const startCapture = async () => {
    setErr("");
    setResult(null);
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frames: (number | null)[] = [];

    const finish = () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
      setRecording(false);
      const res = evaluateToneContour(tone, frames);
      setResult(res);
      if (res.points.length >= 4) {
        logActivity("pron", 1);
        addXp(res.score >= 80 ? 4 : 2);
      }
    };

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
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
      timer = setTimeout(finish, 2400);
      cleanupRef.current = finish;
    } catch {
      setRecording(false);
      setErr("Không mở được micro. Hãy cấp quyền micro cho trình duyệt để đo cao độ giọng.");
    }
  };

  const W = 340;
  const H = 150;
  const padX = 28;
  const padY = 16;
  const toX = (t: number) => padX + t * (W - padX * 2);
  const toY = (chao: number) => padY + ((5 - chao) / 4) * (H - padY * 2);
  const toPath = (pts: [number, number][]) =>
    pts.map(([t, y], idx) => `${idx === 0 ? "M" : "L"}${toX(t).toFixed(1)},${toY(y).toFixed(1)}`).join(" ");

  return (
    <section className="card p-5 md:p-6 space-y-4" data-testid="pitch-recorder">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary flex items-center gap-1.5">
            <Activity size={14} /> Phòng đo sóng âm Thanh điệu (Web Audio F0)
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold mt-0.5">So đường cao độ giọng thật với chuẩn 5 bậc</h2>
        </div>
        <div className="flex gap-1.5">
          {SAMPLE_SYLLABLES.map((s, idx) => (
            <button
              key={s.key}
              onClick={() => { setSylIdx(idx); setResult(null); }}
              className={`pill !px-3 !py-1 text-xs font-bold ${sylIdx === idx ? "bg-ink text-bg dark:bg-primary dark:text-on-primary" : "bg-bg-soft"}`}
            >
              {s.key}
            </button>
          ))}
        </div>
      </div>

      {/* Chọn 1 trong 4 thanh */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {([1, 2, 3, 4] as const).map((t) => {
          const py = numToMark(`${currentSyl.key}${t}`);
          const hz = currentSyl.tones[t - 1];
          const active = tone === t;
          return (
            <button
              key={t}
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
            {/* Đường chuẩn chấm đứt */}
            <path
              d={toPath(REF_PATHS[tone])}
              fill="none"
              stroke={`var(--tone${tone})`}
              strokeWidth="4"
              strokeDasharray="6 5"
              strokeLinecap="round"
              opacity="0.65"
            />
            {/* Đường cao độ giọng thật */}
            {result && result.points.length >= 2 && (
              <path
                d={toPath(result.points)}
                fill="none"
                stroke="var(--jade)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
          <div className="flex items-center justify-center gap-4 text-[11px] text-muted mt-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 border-t-2 border-dashed border-primary inline-block" /> Đường chuẩn Thanh {tone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-1 rounded bg-jade inline-block" /> Đường giọng của bạn
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => playPinyinSyllable(currentSyl.key, tone, currentHz, 0.85)}
              className="btn btn-ghost !py-2.5 !px-4 text-sm"
            >
              <Volume2 size={16} /> 1. Nghe mẫu ({markedPy} · {currentHz})
            </button>
            {mounted && canRecord() ? (
              recording ? (
                <button
                  onClick={() => cleanupRef.current()}
                  className="btn bg-danger text-white !py-2.5 !px-4 text-sm animate-pulse"
                >
                  <Square size={16} /> Đang đo… Bấm để dừng
                </button>
              ) : (
                <button
                  onClick={startCapture}
                  data-testid="pitch-record-btn"
                  className="btn btn-primary !py-2.5 !px-4 text-sm"
                >
                  <Mic size={16} /> 2. Thu giọng & đo (2.4s)
                </button>
              )
            ) : (
              mounted && <span className="text-xs text-muted">Trình duyệt này chưa hỗ trợ thu âm Web Audio.</span>
            )}
          </div>

          {err && <div className="text-xs text-danger">{err}</div>}

          {result ? (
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
          ) : (
            <p className="text-xs text-muted leading-relaxed">
              Bấm <b>Nghe mẫu</b> rồi bấm <b>Thu giọng & đo</b> và phát âm rõ một âm tiết <b>{markedPy} ({currentHz})</b>.
              Hệ thống xử lý sóng âm trực tiếp trên trình duyệt (0% tải khi nghỉ, hoạt động cả khi mất mạng).
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
