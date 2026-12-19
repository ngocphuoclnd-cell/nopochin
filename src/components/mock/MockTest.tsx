"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Volume2, ChevronLeft, ChevronRight, Send, Trophy, RotateCcw, Headphones, BookOpen, PenLine, Check, X } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { speak } from "@/lib/tts";
import { buildMockTest, isCorrect, KIND_LABEL, MOCK_CONFIG, scoreMock, SECTION_LABEL, type MockQ, type MockScore, type MockSection, type MockSource } from "@/lib/mockTest";
import { ImeCandidateInput } from "@/components/quiz/ImeCandidateInput";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import type { Word } from "@/lib/types";

const SECTIONS: MockSection[] = ["nghe", "doc", "viet"];
const SECTION_ICON = { nghe: Headphones, doc: BookOpen, viet: PenLine };
const MAX_PLAYS = 2;

function fmt(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MockTest() {
  const mounted = useMounted();
  const lessons = useProgress((s) => s.lessons);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const logAnswer = useProgress((s) => s.logAnswer);
  const [level, setLevel] = useState(1);
  const [qs, setQs] = useState<MockQ[] | null>(null);
  const [poolWords, setPoolWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(false);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [endAt, setEndAt] = useState(0);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<MockScore | null>(null);
  const [built, setBuilt] = useState<Record<string, number[]>>({});
  const submittedRef = useRef(false);
  const submitRef = useRef<() => void>(() => {});

  const history = useMemo(() => Object.entries(lessons).filter(([k]) => k.startsWith("m:")).map(([k, v]) => ({ level: Number(k.split(":")[1].replace("hsk", "")), at: Number(k.split(":")[2]), best: v.best ?? 0, passed: !!v.passed })).sort((a, b) => b.at - a.at).slice(0, 8), [lessons]);

  const start = async () => {
    setLoading(true);
    const levels = Array.from({ length: level }, (_, k) => k + 1);
    const [datas, src] = await Promise.all([Promise.all(levels.map(loadLevel)), fetch("/data/mock-src.json").then((r) => r.json() as Promise<MockSource>)]);
    const words: Word[] = datas.flatMap((d) => d.lessons.flatMap((l) => l.words));
    const test = buildMockTest(level, words, src);
    submittedRef.current = false;
    setPoolWords(words);
    setQs(test); setI(0); setAnswers({}); setPlays({}); setBuilt({}); setResult(null);
    const t = Date.now();
    setNow(t);
    setEndAt(t + MOCK_CONFIG[level].minutes * 60_000);
    setLoading(false);
  };

  const submit = () => {
    if (!qs || submittedRef.current) return;
    submittedRef.current = true;
    const sc = scoreMock(qs, answers);
    for (const q of qs) logAnswer(isCorrect(q, answers[q.id]));
    recordQuiz(`m:hsk${level}:${Date.now()}`, sc.percent);
    addXp(Math.round(sc.percent * 50) + (sc.passed ? 20 : 0));
    setResult(sc);
  };
  useEffect(() => { submitRef.current = submit; });

  // đồng hồ đếm ngược, hết giờ tự nộp
  useEffect(() => {
    if (!qs || result || !endAt) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= endAt) submitRef.current();
    }, 1000);
    return () => clearInterval(t);
  }, [qs, result, endAt]);

  if (!mounted) return <div className="card h-80 animate-pulse" />;

  // ---------- màn hình bắt đầu ----------
  if (!qs) {
    const cfg = MOCK_CONFIG[level];
    return (
      <div className="space-y-6">
        <div>
          <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Mô phỏng dạng bài HSK 3.0</div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Thi thử HSK</h1>
          <p className="text-muted mt-2">Đề được tạo ngẫu nhiên mỗi lần từ kho từ vựng, câu ví dụ, hội thoại và bài đọc của NopoChin — 3 phần Nghe, Đọc, Viết, có tính giờ, chấm điểm từng phần như thi thật.</p>
        </div>
        <div className="card p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6].map((lv) => (
              <button key={lv} onClick={() => setLevel(lv)} className={`rounded-2xl border-2 px-5 py-3 font-extrabold ${level === lv ? "border-primary bg-primary text-on-primary" : "border-border hover:border-primary"}`}>HSK {lv}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {SECTIONS.map((s) => { const I = SECTION_ICON[s]; return <div key={s} className="rounded-2xl bg-bg p-3"><I className="mx-auto text-primary" size={20} /><div className="font-bold mt-1">{cfg[s]} câu</div><div className="text-xs text-muted">{SECTION_LABEL[s]}</div></div>; })}
            <div className="rounded-2xl bg-gold-soft p-3"><Clock className="mx-auto text-ink" size={20} /><div className="font-bold mt-1">{cfg.minutes} phút</div><div className="text-xs text-muted">Thời gian</div></div>
          </div>
          <ul className="text-sm text-muted list-disc list-inside space-y-1">
            <li>Phần nghe: mỗi câu được nghe tối đa {MAX_PLAYS} lần (bấm loa). Cần bật âm thanh.</li>
            <li>Đạt khi tổng điểm ≥ 60%. Hết giờ hệ thống tự nộp bài.</li>
            <li>Đây là đề luyện tập do NopoChin tự sinh, không phải đề thi chính thức.</li>
          </ul>
          <button onClick={start} disabled={loading} className="btn btn-primary !px-8 !py-3">{loading ? "Đang tạo đề…" : `Bắt đầu thi HSK ${level}`}</button>
        </div>
        {history.length > 0 && (
          <div className="card p-5">
            <div className="font-bold mb-2">Lịch sử thi thử</div>
            <div className="divide-y divide-border text-sm">
              {history.map((h) => (
                <div key={h.at} className="flex items-center justify-between py-2">
                  <span>HSK {h.level} · {new Date(h.at).toLocaleString("vi-VN")}</span>
                  <span className={`pill ${h.passed ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>{Math.round(h.best * 100)}% · {h.passed ? "Đạt" : "Chưa đạt"}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------- kết quả ----------
  if (result) {
    return (
      <div className="space-y-5">
        <div className="card p-6 md:p-8 text-center animate-pop">
          <Trophy className={`mx-auto ${result.passed ? "text-gold" : "text-muted"}`} size={48} />
          <h1 className="text-3xl font-extrabold mt-2">Kết quả thi thử HSK {level}</h1>
          <div className="text-6xl font-extrabold mt-3 tabular-nums" style={{ color: result.passed ? "var(--jade)" : "var(--danger)" }}>{result.total}<span className="text-2xl text-muted">/{result.max}</span></div>
          <div className={`pill mt-2 ${result.passed ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>{result.passed ? "ĐẠT" : "CHƯA ĐẠT"} · cần ≥ {Math.round(result.max * 0.6)} điểm</div>
          <div className="grid grid-cols-3 gap-3 mt-6 max-w-lg mx-auto">
            {SECTIONS.map((s) => (
              <div key={s} className="rounded-2xl bg-bg p-3">
                <div className="text-xs text-muted">{SECTION_LABEL[s]}</div>
                <div className="text-2xl font-extrabold">{result.sections[s].score}</div>
                <div className="text-[11px] text-muted">{result.sections[s].correct}/{result.sections[s].total} câu</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            <button onClick={start} className="btn btn-primary"><RotateCcw size={16} /> Làm đề mới</button>
            <button onClick={() => setQs(null)} className="btn btn-ghost">Chọn cấp khác</button>
            <Link href="/on-tap" className="btn btn-ghost">Ôn tập</Link>
          </div>
        </div>
        <div className="card p-5">
          <div className="font-bold mb-3">Xem lại bài làm</div>
          <div className="space-y-3">
            {qs.map((q, k) => {
              const ok = isCorrect(q, answers[q.id]);
              return (
                <div key={q.id} className={`rounded-xl border p-3 text-sm ${ok ? "border-jade/40 bg-jade-soft/40" : "border-danger/40 bg-danger-soft/40"}`}>
                  <div className="flex items-center gap-2 font-semibold">{ok ? <Check size={15} className="text-jade" /> : <X size={15} className="text-danger" />} Câu {k + 1} · {KIND_LABEL[q.kind]}</div>
                  {q.audio && <button onClick={() => speak(q.audio!)} className="han-sans text-base mt-1 inline-flex items-center gap-1"><Volume2 size={14} className="text-primary" /> {q.audio}</button>}
                  {q.text && <div className="han-sans mt-1">{q.text}</div>}
                  <div className="mt-1">Bạn chọn: <b className="han-sans">{answers[q.id] ?? "—"}</b> · Đáp án: <b className="han-sans text-jade">{q.answer}</b></div>
                  {q.explain && <div className="text-xs text-muted mt-0.5 han-sans">{q.explain}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ---------- đang làm bài ----------
  const q = qs[i];
  const left = Math.max(0, Math.round((endAt - now) / 1000));
  const answered = Object.keys(answers).length;
  const setAns = (v: string) => setAnswers((a) => ({ ...a, [q.id]: v }));
  const play = () => {
    const c = plays[q.id] ?? 0;
    if (!q.audio || c >= MAX_PLAYS) return;
    setPlays((p) => ({ ...p, [q.id]: c + 1 }));
    speak(q.audio, { rate: 0.85 });
  };
  const b = built[q.id] ?? [];

  return (
    <div className="space-y-4">
      <div className="card p-3 flex flex-wrap items-center gap-3 sticky top-[68px] z-30">
        <span className="font-extrabold">HSK {level}</span>
        <div className="flex gap-1">
          {SECTIONS.map((s) => {
            const first = qs.findIndex((x) => x.section === s);
            if (first < 0) return null;
            const I = SECTION_ICON[s];
            return <button key={s} onClick={() => setI(first)} className={`pill !py-1.5 ${q.section === s ? "bg-primary text-on-primary" : "bg-bg-soft"}`}><I size={13} /> {SECTION_LABEL[s].split(" ")[0]}</button>;
          })}
        </div>
        <span className={`ml-auto pill !py-1.5 tabular-nums ${left < 120 ? "bg-danger text-white" : "bg-gold-soft"}`} data-testid="mock-timer"><Clock size={13} /> {fmt(left)}</span>
        <button onClick={() => { if (answered < qs.length && !confirm(`Còn ${qs.length - answered} câu chưa làm. Nộp bài?`)) return; submit(); }} className="btn btn-primary !py-1.5 text-sm"><Send size={14} /> Nộp bài</button>
      </div>

      <div className="card p-5 md:p-8" key={q.id}>
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
          <span>{SECTION_LABEL[q.section]} · {KIND_LABEL[q.kind]}</span>
          <span>Câu {i + 1}/{qs.length}</span>
        </div>

        <div className="py-6 text-center space-y-3">
          {q.audio && (
            <div>
              <button onClick={play} disabled={(plays[q.id] ?? 0) >= MAX_PLAYS} className="w-20 h-20 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg mx-auto disabled:opacity-40" aria-label="Nghe">
                <Volume2 size={34} />
              </button>
              <div className="text-xs text-muted mt-2">Còn {MAX_PLAYS - (plays[q.id] ?? 0)} lượt nghe</div>
            </div>
          )}
          {q.kind === "write-hanzi" && <div className="text-3xl font-bold">{q.hint}</div>}
          {q.text && <div className={`${q.kind === "read-passage" ? "text-left han-sans text-lg leading-relaxed" : q.kind.startsWith("listen") || q.kind.startsWith("write") ? "text-xl font-semibold" : "han-sans text-2xl"}`}>{q.text}</div>}
        </div>

        {q.options && (
          <div className={`grid gap-2 ${q.options.length === 2 ? "grid-cols-2 max-w-sm mx-auto" : "sm:grid-cols-2"}`}>
            {q.options.map((o, k) => (
              <button key={o + k} onClick={() => setAns(o)} className={`rounded-2xl border-2 px-4 py-3 text-left transition flex gap-3 items-center ${answers[q.id] === o ? "border-primary bg-primary-soft/60" : "border-border hover:border-primary/50"}`}>
                <span className="kbd shrink-0">{String.fromCharCode(65 + k)}</span>
                <span className={/\p{Script=Han}/u.test(o) ? "han-sans text-lg" : "text-[15px]"}>{o}</span>
              </button>
            ))}
          </div>
        )}

        {q.kind === "write-order" && q.tokens && (
          <div className="space-y-3">
            <div className="min-h-[60px] rounded-2xl border-2 border-dashed border-border p-3 flex flex-wrap gap-2">
              {b.map((k, j) => <button key={j} onClick={() => { const nb = b.filter((_, x) => x !== j); setBuilt((m) => ({ ...m, [q.id]: nb })); setAns(nb.map((x) => q.tokens![x]).join("")); }} className="han-sans text-xl px-3 py-1.5 rounded-xl bg-primary text-on-primary">{q.tokens![k]}</button>)}
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {q.tokens.map((t, k) => <button key={k} disabled={b.includes(k)} onClick={() => { const nb = [...b, k]; setBuilt((m) => ({ ...m, [q.id]: nb })); setAns(nb.map((x) => q.tokens![x]).join("")); }} className="han-sans text-xl px-3 py-1.5 rounded-xl border-2 border-border bg-surface hover:border-primary disabled:opacity-25" data-testid="mock-token">{t}</button>)}
            </div>
          </div>
        )}

        {q.kind === "write-hanzi" && (
          <ImeCandidateInput
            pool={poolWords}
            targetWord={poolWords.find((w) => w.hz === q.answer)}
            value={answers[q.id] ?? ""}
            onChange={(v) => setAns(v)}
            placeholder="Gõ chữ Hán hoặc gõ pinyin không dấu để chọn chữ đồng âm…"
          />
        )}

        <div className="flex justify-between mt-6">
          <button disabled={i === 0} onClick={() => setI(i - 1)} className="btn btn-ghost"><ChevronLeft size={16} /> Câu trước</button>
          {i < qs.length - 1 ? <button onClick={() => setI(i + 1)} className="btn btn-primary">Câu sau <ChevronRight size={16} /></button>
            : <button onClick={() => { if (answered < qs.length && !confirm(`Còn ${qs.length - answered} câu chưa làm. Nộp bài?`)) return; submit(); }} className="btn btn-gold"><Send size={16} /> Nộp bài</button>}
        </div>
      </div>

      <div className="card p-3 flex flex-wrap gap-1.5" aria-label="Danh sách câu">
        {qs.map((x, k) => (
          <button key={x.id} onClick={() => setI(k)} className={`w-8 h-8 rounded-lg text-xs font-bold ${k === i ? "bg-primary text-on-primary" : answers[x.id] ? "bg-jade-soft text-jade" : "bg-bg-soft text-muted"}`}>{k + 1}</button>
        ))}
      </div>
    </div>
  );
}
