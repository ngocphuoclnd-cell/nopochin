"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Play, Mic, Square, ChevronLeft, ChevronRight, Repeat2, Headphones, Search, X } from "lucide-react";
import { levelLabel } from "@/lib/levels";
import type { Sentence } from "@/lib/types";
import { speak } from "@/lib/tts";
import { canRecognize, canRecord, compareHanzi, recordOnce, type Recording } from "@/lib/speech";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { useDisplayZh } from "@/components/common/Tone";

async function loadSentences(): Promise<Record<string, Sentence[]>> {
  const r = await fetch("/data/sentences.json");
  return r.json();
}

export function Shadowing() {
  const params = useSearchParams();
  const custom = params.get("text");
  const customViParam = params.get("vi") ?? "";
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const [level, setLevel] = useState(1);
  const [all, setAll] = useState<Record<string, Sentence[]>>({});
  const [i, setI] = useState(0);
  const [q, setQ] = useState("");
  const [rate, setRate] = useState(0.8);
  const [recording, setRecording] = useState(false);
  const [rec, setRec] = useState<Recording | null>(null);
  const [error, setError] = useState("");
  const [prevCustom, setPrevCustom] = useState(custom);
  if (prevCustom !== custom) {
    setPrevCustom(custom);
    setRec(null);
    setError("");
  }
  const stopRef = useRef<() => void>(() => {});
  const audioRef = useRef<HTMLAudioElement>(null);
  const prevUrlRef = useRef<string | null>(null);
  const playTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showPinyin = useProgress((s) => s.settings.showPinyin);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  const stopRecording = () => {
    const fn = stopRef.current;
    stopRef.current = () => {};
    setRecording(false);
    try { fn(); } catch { /* ignore */ }
  };

  useEffect(() => {
    return () => {
      try { stopRef.current(); } catch { /* ignore */ }
      clearTimeout(playTimerRef.current);
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  useEffect(() => { loadSentences().then(setAll); }, []);
  const [customPy, setCustomPy] = useState("");
  useEffect(() => {
    if (custom) import("pinyin-pro").then(({ pinyin }) => setCustomPy(pinyin(custom)));
  }, [custom]);

  const fallbackMatched = custom
    ? Object.values(all).flat().find((x) => x.zh === custom || x.zh.replace(/[，。！？、\s]/g, "") === custom.replace(/[，。！？、\s]/g, ""))
    : undefined;
  const rawList: Sentence[] = custom
    ? [{ zh: custom, py: fallbackMatched?.py ?? customPy, vi: customViParam || fallbackMatched?.vi }]
    : all[level] ?? [];
  const trimmedQ = q.trim().toLowerCase();
  const list: Sentence[] = !custom && trimmedQ
    ? rawList.filter(
        (x) =>
          x.zh.includes(trimmedQ) ||
          (x.py?.toLowerCase().includes(trimmedQ) ?? false) ||
          (x.vi?.toLowerCase().includes(trimmedQ) ?? false),
      )
    : rawList;
  const safeI = list.length ? Math.min(Math.max(0, i), list.length - 1) : 0;
  const s = list[safeI];

  const goTo = (nextI: number, nextLevel = level) => {
    stopRecording();
    if (prevUrlRef.current) { URL.revokeObjectURL(prevUrlRef.current); prevUrlRef.current = null; }
    setRec(null); setError(""); setI(Math.max(0, nextI));
    if (nextLevel !== level) { setLevel(nextLevel); setQ(""); }
  };

  const playModel = () => s && speak(s.zh, { rate });
  const startRec = async () => {
    setError("");
    try {
      setRecording(true);
      const { stop, result } = await recordOnce(Math.max(4000, [...(s?.zh ?? "")].length * 700), () => setRecording(false));
      stopRef.current = stop;
      const r = await result;
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = r.url;
      setRec(r);
      addXp(2);
      logActivity("speak");
    } catch {
      setError("Không truy cập được micro. Hãy cho phép quyền micro trong trình duyệt.");
    } finally {
      stopRef.current = () => {};
      setRecording(false);
    }
  };
  const playMine = () => { audioRef.current?.play().catch(() => {}); };
  const playBoth = async () => {
    if (!s) return;
    clearTimeout(playTimerRef.current);
    await speak(s.zh, { rate });
    playTimerRef.current = setTimeout(() => { audioRef.current?.play().catch(() => {}); }, 300);
  };

  const cmp = rec?.transcript && s ? compareHanzi(s.zh, rec.transcript) : null;
  const hanChars = s ? [...dzh(s.zh)] : [];
  let hanIdx = -1;

  return (
    <div className="space-y-4">
      {custom ? (
        <div className="flex items-center justify-between gap-2">
          <Link href="/cong-cu/shadowing/" className="btn btn-ghost !py-1.5 !px-3 text-xs">
            <ArrowLeft size={14} /> Về kho 420 câu mẫu HSK 1–9
          </Link>
        </div>
      ) : (
        <div className="card p-3 space-y-2.5">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="flex gap-1 flex-wrap">
              {[1, 2, 3, 4, 5, 6, 7].map((lv) => (
                <button key={lv} onClick={() => goTo(0, lv)} className={`pill !px-3 !py-1.5 ${level === lv ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>{levelLabel(lv)}</button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted">
              {list.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <span className="sr-only">Chọn nhanh câu mẫu</span>
                  <select
                    aria-label="Nhảy nhanh tới câu mẫu"
                    value={safeI}
                    onChange={(e) => goTo(Number(e.target.value))}
                    className="rounded-xl border border-border bg-bg px-2 py-1 text-xs font-semibold text-ink outline-none focus:border-primary"
                  >
                    {list.map((item, idx) => (
                      <option key={idx} value={idx}>
                        Câu {idx + 1}/{list.length} · {item.zh.slice(0, 12)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!list.length && !trimmedQ && <span>Đang tải câu mẫu…</span>}
            </div>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setI(0); }}
              placeholder={`Tìm nhanh trong ${rawList.length || 60} câu ${levelLabel(level)} (chữ Hán, pinyin hoặc nghĩa Việt)…`}
              className="w-full rounded-xl border border-border bg-bg pl-8 pr-8 py-1.5 text-xs outline-none focus:border-primary han-sans"
            />
            {q && (
              <button
                type="button"
                onClick={() => { setQ(""); setI(0); }}
                aria-label="Xóa từ khóa lọc câu"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {!s && trimmedQ ? (
        <div className="card p-6 text-center text-sm text-muted space-y-2">
          <div>Không tìm thấy câu mẫu khớp “{q}” ở {levelLabel(level)}.</div>
          <button type="button" onClick={() => { setQ(""); setI(0); }} className="btn btn-ghost !py-1.5 !px-3 text-xs">
            Xem lại toàn bộ {rawList.length} câu
          </button>
        </div>
      ) : !s ? (
        <div className="card h-56 animate-pulse" />
      ) : null}
      {s && (
        <div className="card p-6 md:p-10 text-center">
          <div className="han text-3xl md:text-4xl leading-relaxed">
            {hanChars.map((c, k) => {
              const isHan = /\p{Script=Han}/u.test(c);
              if (isHan) hanIdx++;
              const cls = cmp && isHan ? (cmp.matched[hanIdx] ? "text-jade" : "text-danger underline decoration-dotted") : "";
              return <span key={k} className={cls}>{c}</span>;
            })}
          </div>
          {showPinyin && s.py && <div className="text-muted mt-2">{s.py}</div>}
          {(s.vi || s.en) && <div className="text-sm mt-2">{s.vi ?? `🇬🇧 ${s.en}`}</div>}

          <div className="flex items-center justify-center gap-2 mt-5 text-xs">
            <span className="text-muted">Tốc độ:</span>
            {[0.6, 0.8, 1].map((r) => (
              <button key={r} onClick={() => setRate(r)} className={`pill ${rate === r ? "bg-gold text-[#2a211c]" : "bg-bg-soft"}`}>{r}×</button>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-3 mt-5">
            <button onClick={playModel} className="btn btn-primary !py-3 !px-5"><Play size={18} /> 1. Nghe mẫu</button>
            {mounted && canRecord() ? (
              recording ? (
                <button onClick={stopRecording} className="btn bg-danger text-white !py-3 !px-5 animate-pulse"><Square size={18} /> Dừng ghi</button>
              ) : (
                <button onClick={startRec} className="btn btn-gold !py-3 !px-5"><Mic size={18} /> 2. Nhại & ghi âm</button>
              )
            ) : mounted ? <span className="text-xs text-muted self-center">Trình duyệt không hỗ trợ ghi âm</span> : null}
            <button disabled={!rec} onClick={playMine} className="btn btn-ghost !py-3"><Headphones size={18} /> 3. Nghe lại mình</button>
            <button disabled={!rec} onClick={playBoth} className="btn btn-ghost !py-3"><Repeat2 size={18} /> Mẫu → mình</button>
          </div>
          {rec && <audio ref={audioRef} src={rec.url} className="hidden" />}
          {error && <div className="text-danger text-sm mt-3">{error}</div>}

          {rec && (
            <div className="mt-5 rounded-2xl bg-bg p-4 text-sm animate-pop">
              {cmp ? (
                <>
                  <div className="text-3xl font-extrabold" style={{ color: cmp.score >= 0.8 ? "var(--jade)" : cmp.score >= 0.5 ? "var(--gold)" : "var(--danger)" }}>{Math.round(cmp.score * 100)}%</div>
                  <div className="text-muted">Máy nghe được: <span className="han-sans text-ink">{rec.transcript}</span></div>
                  <div className="text-xs text-muted mt-1">Chữ màu đỏ là chỗ máy chưa nhận ra — luyện lại chỗ đó.</div>
                </>
              ) : (
                <div className="text-muted">{mounted && canRecognize() ? "Máy chưa nhận ra câu nói — thử nói to, rõ hơn." : "Trình duyệt này không có nhận dạng giọng nói. Hãy tự so sánh bằng nút “Mẫu → mình” (Chrome/Edge có chấm điểm tự động)."}</div>
              )}
            </div>
          )}

          {!custom && (
            <div className="flex justify-between mt-6">
              <button disabled={safeI <= 0} onClick={() => goTo(Math.max(0, safeI - 1))} className="btn btn-ghost disabled:opacity-40 disabled:cursor-not-allowed"><ChevronLeft size={16} /> Câu trước</button>
              <button disabled={safeI >= list.length - 1} onClick={() => goTo(Math.min(list.length - 1, safeI + 1))} className="btn btn-ghost disabled:opacity-40 disabled:cursor-not-allowed">Câu sau <ChevronRight size={16} /></button>
            </div>
          )}
        </div>
      )}
      <div className="card p-4 text-sm text-muted">
        <b className="text-ink">Cách luyện hiệu quả:</b> nghe mẫu 2–3 lần ở tốc độ 0.6×, nhại theo từng cụm; sau đó tăng lên 0.8× rồi 1×. Chú ý bắt chước <b>thanh điệu và chỗ ngắt hơi</b>, không chỉ từng chữ.
      </div>
    </div>
  );
}
