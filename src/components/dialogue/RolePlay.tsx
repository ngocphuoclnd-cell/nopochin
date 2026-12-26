"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Volume2, Eye, ArrowRight, RotateCcw, User, Bot } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/tts";
import { canRecognize, canRecord, compareHanzi, recordOnce } from "@/lib/speech";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { useDisplayZh } from "@/components/common/Tone";

export interface RoleLine { role: number; zh: string; vi: string; py: string }

export function RolePlay({ roles, lines }: { roles: string[]; lines: RoleLine[] }) {
  const mounted = useMounted();
  const [me, setMe] = useState<number | null>(null);
  const [i, setI] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [recording, setRecording] = useState(false);
  const [scores, setScores] = useState<Record<number, number>>({});
  const [heard, setHeard] = useState<Record<number, string>>({});
  const [audio, setAudio] = useState<Record<number, string>>({});
  const stopRef = useRef<() => void>(() => {});
  const audioUrlsRef = useRef<Record<number, string>>({});
  const rewardedRef = useRef(false);
  const showPinyin = useProgress((s) => s.settings.showPinyin);
  const dzh = useDisplayZh();
  const logActivity = useProgress((s) => s.logActivity);
  const addXp = useProgress((s) => s.addXp);
  const done = i >= lines.length;
  const line = lines[i];

  const revokeAllAudio = () => {
    for (const url of Object.values(audioUrlsRef.current)) {
      URL.revokeObjectURL(url);
    }
    audioUrlsRef.current = {};
  };

  // lượt của máy: đọc rồi tự chuyển sang lượt kế tiếp
  useEffect(() => {
    if (me === null || done || line.role === me) return;
    let cancelled = false;
    speak(line.zh).then(() => { if (!cancelled) setTimeout(() => setI((x) => x + 1), 400); });
    return () => { cancelled = true; };
  }, [me, i, done, line, lines]);

  // thưởng XP đúng 1 lần khi hoàn thành toàn bộ lượt hội thoại nhập vai
  useEffect(() => {
    if (done && me !== null && !rewardedRef.current) {
      rewardedRef.current = true;
      addXp(5);
    }
  }, [done, me, addXp]);

  useEffect(() => () => {
    stopSpeaking();
    revokeAllAudio();
  }, []);

  const record = async () => {
    try {
      setRecording(true);
      const { stop, result } = await recordOnce(Math.max(4000, [...line.zh].length * 650), () => setRecording(false));
      stopRef.current = stop;
      const r = await result;
      if (audioUrlsRef.current[i]) URL.revokeObjectURL(audioUrlsRef.current[i]);
      audioUrlsRef.current[i] = r.url;
      setAudio((a) => ({ ...a, [i]: r.url }));
      logActivity("speak");
      if (r.transcript) {
        setHeard((h) => ({ ...h, [i]: r.transcript! }));
        setScores((s) => ({ ...s, [i]: compareHanzi(line.zh, r.transcript!).score }));
      }
      setReveal(true);
    } catch {
      setRecording(false);
      setReveal(true);
    }
  };

  const next = () => { setReveal(false); setI((x) => x + 1); };
  const restart = () => { revokeAllAudio(); rewardedRef.current = false; setI(0); setReveal(false); setScores({}); setHeard({}); setAudio({}); };

  if (me === null) {
    return (
      <div className="card p-6 text-center">
        <div className="font-extrabold text-lg">Chọn vai của bạn</div>
        <p className="text-sm text-muted mt-1">Máy sẽ đọc lời của vai còn lại. Đến lượt bạn, hãy nhìn câu tiếng Việt và nói bằng tiếng Trung.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-5 max-w-md mx-auto">
          {roles.map((r, k) => (
            <button key={k} onClick={() => setMe(k)} className="rounded-2xl border-2 border-border hover:border-primary p-4 font-bold"><User className="mx-auto mb-1 text-primary" /> {r}</button>
          ))}
        </div>
        {mounted && !canRecord() && <p className="text-xs text-muted mt-4">Trình duyệt không hỗ trợ ghi âm — bạn vẫn có thể nói to rồi tự so sánh với câu mẫu.</p>}
      </div>
    );
  }

  if (done) {
    const vals = Object.values(scores);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    return (
      <div className="card p-6 text-center animate-pop">
        <div className="text-2xl font-extrabold">Hoàn thành nhập vai! 🎭</div>
        {avg !== null ? (
          <div className="text-5xl font-extrabold mt-3" style={{ color: avg >= 0.8 ? "var(--jade)" : avg >= 0.5 ? "var(--gold)" : "var(--danger)" }}>{Math.round(avg * 100)}%</div>
        ) : (
          <p className="text-muted mt-2">Hãy luyện lại vài lần đến khi nói trôi chảy không cần nhìn câu.</p>
        )}
        <div className="flex justify-center gap-2 mt-5">
          <button onClick={restart} className="btn btn-primary"><RotateCcw size={16} /> Luyện lại</button>
          <button onClick={() => { setMe(me === 0 ? 1 : 0); restart(); }} className="btn btn-ghost">Đổi vai</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* các lượt đã qua */}
      <div className="space-y-2">
        {lines.slice(0, i).map((l, k) => (
          <div key={k} className={`flex ${l.role === me ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-left ${l.role === me ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>
              <div className="han-sans text-lg">{dzh(l.zh)}</div>
              {scores[k] !== undefined && <div className="text-[11px] opacity-80">Độ khớp {Math.round(scores[k] * 100)}%</div>}
            </div>
          </div>
        ))}
      </div>

      <div className={`card p-5 border-2 ${line.role === me ? "border-primary" : "border-border"}`}>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
          {line.role === me ? <><User size={14} /> Lượt của bạn ({roles[me]})</> : <><Bot size={14} /> {roles[line.role]} đang nói…</>}
          <span className="ml-auto">{i + 1}/{lines.length}</span>
        </div>
        {line.role === me ? (
          <>
            <div className="text-xl font-bold mt-3">“{line.vi}”</div>
            <div className="text-sm text-muted">Nói câu này bằng tiếng Trung</div>
            {reveal && (
              <div className="mt-3 rounded-xl bg-bg p-3 animate-pop">
                <div className="han-sans text-2xl">
                  {heard[i] ? (() => { const m = compareHanzi(line.zh, heard[i]).matched; let h = -1; return [...dzh(line.zh)].map((c, k) => { const han = /\p{Script=Han}/u.test(c); if (han) h++; return <span key={k} className={han ? (m[h] ? "text-jade" : "text-danger") : ""}>{c}</span>; }); })() : dzh(line.zh)}
                </div>
                {showPinyin && <div className="text-sm text-muted">{line.py}</div>}
                {heard[i] && <div className="text-xs text-muted mt-1">Máy nghe được: <span className="han-sans text-ink">{heard[i]}</span> · {Math.round((scores[i] ?? 0) * 100)}%</div>}
                {audio[i] && <audio src={audio[i]} controls className="mt-2 h-8 w-full" />}
              </div>
            )}
            <div className="flex flex-wrap gap-2 mt-4">
              {mounted && canRecord() && (recording ? (
                <button onClick={() => stopRef.current()} className="btn bg-danger text-white animate-pulse"><Square size={16} /> Dừng</button>
              ) : (
                <button onClick={record} className="btn btn-gold"><Mic size={16} /> Nói</button>
              ))}
              {!reveal && <button onClick={() => setReveal(true)} className="btn btn-ghost"><Eye size={16} /> Xem câu</button>}
              <button onClick={() => speak(line.zh)} className="btn btn-ghost"><Volume2 size={16} /> Nghe mẫu</button>
              <button onClick={next} className="btn btn-primary ml-auto">Tiếp <ArrowRight size={16} /></button>
            </div>
            {mounted && canRecord() && !canRecognize() && <p className="text-[11px] text-muted mt-2">Trình duyệt này không chấm điểm tự động; hãy nghe lại bản ghi để tự so sánh (Chrome/Edge có chấm điểm).</p>}
          </>
        ) : (
          <>
            <div className="han-sans text-2xl mt-3">{dzh(line.zh)}</div>
            {showPinyin && <div className="text-sm text-muted">{line.py}</div>}
            <div className="text-sm mt-1">{line.vi}</div>
            <button onClick={() => { stopSpeaking(); setI((x) => x + 1); }} className="btn btn-ghost !py-1.5 text-xs mt-3">Bỏ qua <ArrowRight size={14} /></button>
          </>
        )}
      </div>
    </div>
  );
}
