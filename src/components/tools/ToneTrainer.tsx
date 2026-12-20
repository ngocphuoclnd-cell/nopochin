"use client";
import { useCallback, useEffect, useState } from "react";
import { Volume2, Turtle, RefreshCw, Flame } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { tonesOf } from "@/lib/pinyin";
import { speak } from "@/lib/tts";
import { useProgress } from "@/store/progress";
import type { Word } from "@/lib/types";
import { ToneContour } from "./ToneContour";
import { meaningOf } from "@/lib/quiz";
import { useHz } from "@/components/common/Tone";

type Mode = 1 | 2;

export function ToneTrainer() {
  const [mode, setMode] = useState<Mode>(2);
  const [levels, setLevels] = useState<number[]>([1, 2]);
  const [pool, setPool] = useState<Word[]>([]);
  const [word, setWord] = useState<Word | null>(null);
  const [answer, setAnswer] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0 });
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const logAnswer = useProgress((s) => s.logAnswer);
  const hz = useHz();

  const pickWord = useCallback((p: Word[]) => {
    if (!p.length) return;
    const w = p[Math.floor(Math.random() * p.length)];
    setWord(w);
    setAnswer([]);
    setChecked(false);
    setTimeout(() => speak(w.hz, { rate: 0.8 }), 150);
  }, []);

  useEffect(() => {
    Promise.all(levels.map(loadLevel)).then((ds) => {
      const words = ds.flatMap((d) => d.lessons.flatMap((l) => l.words));
      const p = words.filter((w) => {
        const t = tonesOf(w.py);
        // bỏ các từ có biến điệu (3+3, 不, 一) để âm nghe được khớp với thanh gốc
        // Đơn âm: chỉ thanh 1..4 (khớp 4 nút thanh điệu 1–4); Cặp thanh: âm 1 thuộc 1..4, âm 2 cho phép thanh nhẹ 5 (20 cặp thanh!)
        const sandhi = mode === 2 && ((t[0] === 3 && t[1] === 3) || /[不一]/.test(w.hz));
        if (sandhi || [...w.hz].length !== mode || t.length !== mode) return false;
        if (mode === 1) return t[0] >= 1 && t[0] <= 4;
        return t[0] >= 1 && t[0] <= 4 && t[1] >= 1 && t[1] <= 5;
      });
      setPool(p);
      pickWord(p);
    });
  }, [levels, mode, pickWord]);

  const next = () => pickWord(pool);

  const truth = word ? tonesOf(word.py) : [];

  const pick = (t: number) => {
    if (checked || !word) return;
    const a = [...answer, t];
    setAnswer(a);
    if (a.length === truth.length) {
      const ok = a.every((x, i) => x === truth[i]);
      setChecked(true);
      setStats((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1, streak: ok ? s.streak + 1 : 0 }));
      if (ok) addXp(1);
      logActivity("pron");
      logAnswer(ok);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (["1", "2", "3", "4", "5"].includes(e.key)) {
        const num = Number(e.key);
        if (mode === 1 && num === 5) return;
        if (mode === 2 && answer.length === 0 && num === 5) return;
        pick(num);
      } else if (e.key === "Enter" && checked) next();
      else if (e.key.toLowerCase() === "a" && word) speak(word.hz, { rate: 0.8 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const ok = checked && answer.every((x, i) => x === truth[i]);
  const toneBtns = mode === 1 ? [1, 2, 3, 4] : [1, 2, 3, 4, 5];
  const mText = word ? meaningOf(word) : "";
  const showHv = !!(word?.hv && word.hv.trim().toLowerCase() !== mText.trim().toLowerCase());

  return (
    <div className="space-y-4">
      <div className="card p-3 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex gap-1 p-1 rounded-full bg-bg-soft">
          {([[1, "Đơn âm"], [2, "Cặp thanh"]] as const).map(([m, l]) => (
            <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 rounded-full text-sm font-semibold ${mode === m ? "bg-primary text-on-primary" : "text-muted"}`}>{l}</button>
          ))}
        </div>
        <div className="flex gap-1 flex-wrap">
          {[1, 2, 3, 4].map((lv) => (
            <button key={lv} onClick={() => setLevels((ls) => (ls.includes(lv) ? (ls.length > 1 ? ls.filter((x) => x !== lv) : ls) : [...ls, lv].sort()))}
              className={`pill !px-3 !py-1 ${levels.includes(lv) ? "bg-gold text-[#2a211c]" : "bg-bg-soft text-muted"}`}>HSK {lv}</button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="font-bold tabular-nums">{stats.right}/{stats.total}</span>
          <span className="pill bg-primary-soft text-primary"><Flame size={13} /> {stats.streak}</span>
        </div>
      </div>

      <div className="card p-6 md:p-10 text-center">
        <div className="flex justify-center gap-3">
          <button onClick={() => word && speak(word.hz, { rate: 0.8 })} className="w-24 h-24 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg hover:scale-105 transition" aria-label="Nghe lại">
            <Volume2 size={40} />
          </button>
        </div>
        <button onClick={() => word && speak(word.hz, { rate: 0.55 })} className="mt-3 text-sm text-muted hover:text-primary inline-flex items-center gap-1"><Turtle size={15} /> Nghe chậm</button>
        {!checked && (
          <div className="text-xs text-muted mt-2">
            {mode === 1 ? "Nghe và chọn 1 thanh điệu bên dưới" : "Nghe và bấm lần lượt thanh của âm thứ 1 → âm thứ 2"}
          </div>
        )}

        <div className="flex justify-center gap-2 mt-6 min-h-14">
          {truth.map((_, i) => {
            const a = answer[i];
            const right = checked && a === truth[i];
            const wrong = checked && a !== undefined && a !== truth[i];
            return (
              <div key={i} className={`w-16 h-14 rounded-2xl border-2 grid place-items-center text-2xl font-extrabold ${right ? "border-jade bg-jade-soft" : wrong ? "border-danger bg-danger-soft" : a ? "border-primary" : "border-dashed border-border"}`}>
                {a ? <span className={`t${a}`}>{a === 5 ? "·" : a}</span> : ""}
              </div>
            );
          })}
        </div>

        {checked && word && (
          <div className="mt-6 animate-pop">
            <div className={`font-extrabold ${ok ? "text-jade" : "text-danger"}`}>{ok ? "Chính xác!" : `Đáp án: ${truth.join(" – ")}`}</div>
            <div className="han text-5xl font-bold mt-2">{[...hz(word)].map((c, i) => <span key={i} className={`t${truth[i]}`}>{c}</span>)}</div>
            <div className="text-xl mt-1">{word.py}</div>
            <div className="text-sm text-muted">{mText}{showHv ? ` · ${word.hv}` : ""}</div>
            <div className="flex justify-center mt-3"><ToneContour tones={truth} width={60 + truth.length * 70} height={70} highlight /></div>
            <button onClick={next} className="btn btn-primary mt-4"><RefreshCw size={16} /> Từ tiếp theo (Enter)</button>
          </div>
        )}

        {!checked && (
          <div className={`grid gap-2 mt-6 max-w-md mx-auto ${toneBtns.length === 4 ? "grid-cols-4" : "grid-cols-5"}`}>
            {toneBtns.map((t) => (
              <button
                key={t}
                disabled={mode === 2 && answer.length === 0 && t === 5}
                onClick={() => pick(t)}
                className="rounded-2xl border-2 border-border hover:border-primary disabled:opacity-30 p-1.5 sm:p-2 transition min-w-0"
              >
                <div className={`text-lg sm:text-xl font-extrabold t${t}`}>{t === 5 ? "nhẹ" : t}</div>
                <ToneContour tones={[t]} width={52} height={28} />
              </button>
            ))}
          </div>
        )}
        <div className="hidden md:block text-xs text-muted mt-4">Phím tắt: <span className="kbd">1</span>–<span className="kbd">{mode === 1 ? 4 : 5}</span> chọn thanh · <span className="kbd">A</span> nghe lại · <span className="kbd">Enter</span> tiếp</div>
      </div>
    </div>
  );
}
