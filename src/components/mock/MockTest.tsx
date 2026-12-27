"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Clock, Volume2, ChevronLeft, ChevronRight, Send, Trophy, RotateCcw, Headphones, BookOpen, PenLine, Check, X } from "lucide-react";
import { pinyin } from "pinyin-pro";
import { AdvancedPractice, AdvancedScope } from "./AdvancedPractice";
import { levelLabel } from "@/lib/levels";
import { speak } from "@/lib/tts";
import { mockHistory, buildMockTest, isCorrect, KIND_LABEL, MOCK_CONFIG, scoreMock, SECTION_LABEL, type MockQ, type MockScore, type MockSection, type MockSource } from "@/lib/mockTest";
import { commitTrailingPinyin } from "@/lib/ime";
import { ImeCandidateInput } from "@/components/quiz/ImeCandidateInput";
import { useProgress } from "@/store/progress";
import { mockOutcome, getMockHistory, MOCK_PASS } from "@/lib/assessment";
import { useMounted } from "@/lib/useMounted";
import { useDisplayZh } from "@/components/common/Tone";
import type { LevelData, Word } from "@/lib/types";

const SECTIONS: MockSection[] = ["nghe", "doc", "viet"];
const SECTION_ICON = { nghe: Headphones, doc: BookOpen, viet: PenLine };
const MAX_PLAYS = 2;
const LOAD_TIMEOUT_MS = 60_000;

// Một lần tạo đề dùng chung tín hiệu hủy, không hủy các lượt tải của màn hình khác.
async function loadExamData<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Không tải được ${url}`);
  return response.json();
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function MockTest() {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const lessons = useProgress((s) => s.lessons);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const addToReview = useProgress((s) => s.addToReview);
  const cards = useProgress((s) => s.cards);
  const logAnswer = useProgress((s) => s.logAnswer);
  const [level, setLevel] = useState(1);
  const [qs, setQs] = useState<MockQ[] | null>(null);
  const [poolWords, setPoolWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [endAt, setEndAt] = useState(0);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<MockScore | null>(null);
  const [built, setBuilt] = useState<Record<string, number[]>>({});
  const submittedRef = useRef(false);
  const submitRef = useRef<() => void>(() => {});

  const history = useMemo(() => getMockHistory(lessons).slice(0, 8), [lessons]);

  const loadWarning = loadFailed && (
    <p role="alert" className="text-sm text-danger mt-3">Không thể tạo đề. Hãy kiểm tra kết nối và thử lại.</p>
  );

  const start = async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timeout = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
    setLoadFailed(false);
    setLoading(true);
    try {
      const levels = level === 7 ? [7] : Array.from({ length: level }, (_, k) => k + 1);
      const [datas, src] = await Promise.all([
        Promise.all(levels.map(lv => loadExamData<LevelData>(`/data/hsk/${lv}.json`, controller.signal))),
        loadExamData<MockSource>("/data/mock-src.json", controller.signal),
      ]);
      if (controller.signal.aborted) throw new Error("Hết thời gian tải đề");
      const words = datas.flatMap(d => d.lessons.flatMap(l => l.words));
      const historyKey = `nopochin-mock-recent-${level}`;
      let history: string[] = [];
      try {
        const parsed: unknown = JSON.parse(localStorage.getItem(historyKey) ?? "[]");
        if (Array.isArray(parsed)) history = parsed.filter(k => typeof k === "string").slice(0, 400);
      } catch { /* Storage can be unavailable in private browsing. */ }
      const test = buildMockTest(level, words, src, Date.now(), history);
      const cfg = MOCK_CONFIG[level];
      if (test.length !== cfg.nghe + cfg.doc + cfg.viet) throw new Error("Đề thiếu câu hỏi");

      try {
        localStorage.setItem(historyKey, JSON.stringify(mockHistory(test, history)));
      } catch { /* Quota limits must not block practice. */ }
      submittedRef.current = false;
      setPoolWords(words);
      setQs(test); setI(0); setAnswers({}); setPlays({}); setBuilt({}); setResult(null);
      const t = Date.now();
      setNow(t);
      setEndAt(t + cfg.minutes * 60_000);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      controller.abort();
      if (pending.current === controller) setLoadFailed(true);
    } finally {
      clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  };

  /** Tự chốt Pinyin gõ dở ở câu write-hanzi để thí sinh bấm Câu sau / Nộp bài không bị mất điểm oan */
  const resolveAllWriteAnswers = (rawAnswers: Record<string, string>, list: MockQ[]): Record<string, string> => {
    const out = { ...rawAnswers };
    for (const item of list) {
      if (item.kind !== "write-hanzi") continue;
      const val = out[item.id]?.trim();
      if (!val || /\p{Script=Han}/u.test(val)) continue;
      const targetWord = poolWords.find((w) => w.hz === item.answer);
      const committed = commitTrailingPinyin(val, { pool: poolWords, targetWord }).trim();
      if (committed) out[item.id] = committed;
    }
    return out;
  };

  const goToQuestion = (nextIdx: number, shouldScroll = false) => {
    if (!qs) return;
    const cur = qs[i];
    if (cur?.kind === "write-hanzi") {
      const val = answers[cur.id]?.trim();
      if (val && !/\p{Script=Han}/u.test(val)) {
        const targetWord = poolWords.find((w) => w.hz === cur.answer);
        const committed = commitTrailingPinyin(val, { pool: poolWords, targetWord }).trim();
        if (committed && committed !== answers[cur.id]) {
          setAnswers((a) => ({ ...a, [cur.id]: committed }));
        }
      }
    }
    setI(nextIdx);
    if (shouldScroll && typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = () => {
    if (!qs || submittedRef.current) return;
    submittedRef.current = true;
    const finalAnswers = resolveAllWriteAnswers(answers, qs);
    if (qs.some(q => finalAnswers[q.id]?.trim())) useProgress.getState().logActivity("mock");
    setAnswers(finalAnswers);
    const sc = scoreMock(qs, finalAnswers);
    // Câu bỏ trống vẫn tính vào mẫu số. Chỉ một lượt ôn thật mới thay đổi lịch FSRS.
    for (const q of qs) {
      const answer = finalAnswers[q.id]?.trim();
      if (answer) logAnswer(isCorrect(q, answer));
    }
    recordQuiz(`m:hsk${level}:${Date.now()}`, sc.percent);
    const reward = Math.round(sc.percent * 50) + (sc.passed ? 20 : 0);
    if (reward) addXp(reward);
    setResult(sc);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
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
          <p className="text-muted mt-2">Đề được tạo ngẫu nhiên mỗi lần từ kho từ vựng, câu ví dụ, hội thoại và bài đọc của NopoChin — 3 phần Nghe, Đọc, Viết, có tính giờ, chấm điểm từng phần.</p>
        </div>
        <div className="card p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((lv) => (
              <button key={lv} disabled={loading} onClick={() => { setLoadFailed(false); setLevel(lv); }} className={`rounded-2xl border-2 px-5 py-3 font-extrabold ${level === lv ? "border-primary bg-primary text-on-primary" : "border-border hover:border-primary"}`}>{levelLabel(lv)}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            {SECTIONS.map((s) => { const I = SECTION_ICON[s]; return <div key={s} className="rounded-2xl bg-bg p-3"><I className="mx-auto text-primary" size={20} /><div className="font-bold mt-1">{cfg[s]} câu</div><div className="text-xs text-muted">{SECTION_LABEL[s]}</div></div>; })}
            <div className="rounded-2xl bg-gold-soft p-3"><Clock className="mx-auto text-ink" size={20} /><div className="font-bold mt-1">{cfg.minutes} phút</div><div className="text-xs text-muted">Thời gian</div></div>
          </div>
          <p className="text-sm text-muted">Ưu tiên câu chưa gặp trong các đề gần đây trên thiết bị này.</p>
          {level === 7 && <AdvancedScope />}
          <ul className="text-sm text-muted list-disc list-inside space-y-1">
            <li>Phần nghe: mỗi câu được nghe tối đa {MAX_PLAYS} lần (bấm loa). Cần bật âm thanh.</li>
            <li>{level === 7 ? "Mục tiêu luyện tập từ 60%." : "Đạt khi tổng điểm ≥ 60%."} Hết giờ hệ thống tự nộp bài.</li>
            <li>Đây là đề luyện tập do NopoChin tự sinh, không phải đề thi chính thức.</li>
          </ul>
          {loadWarning}
          <button onClick={start} disabled={loading} className="btn btn-primary !px-8 !py-3">{loading ? "Đang tạo đề…" : `Bắt đầu thi ${levelLabel(level)}`}</button>
        </div>
        {level === 7 && <AdvancedPractice />}
        {history.length > 0 && (
          <div className="card p-5">
            <div className="font-bold mb-2">Lịch sử thi thử</div>
            <div className="divide-y divide-border text-sm">
              {history.map((h) => (
                <div key={h.at} className="flex items-center justify-between py-2">
                  <span>{levelLabel(h.level)} · {new Date(h.at).toLocaleString("vi-VN")}</span>
                  <span className={`pill ${h.passed ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>{h.percent}% · {mockOutcome(h.level, h.passed)}</span>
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
          <h1 className="text-3xl font-extrabold mt-2">Kết quả thi thử {levelLabel(level)}</h1>
          <div className="text-6xl font-extrabold mt-3 tabular-nums" style={{ color: result.passed ? "var(--jade)" : "var(--danger)" }}>{result.total}<span className="text-2xl text-muted">/{result.max}</span></div>
          <div className={`pill mt-2 ${result.passed ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>{level === 7 ? mockOutcome(level, result.passed) : result.passed ? "ĐẠT" : "CHƯA ĐẠT"} · cần ≥ {Math.round(result.max * MOCK_PASS)} điểm</div>
          <div className="grid grid-cols-3 gap-3 mt-6 max-w-lg mx-auto">
            {SECTIONS.map((s) => (
              <div key={s} className="rounded-2xl bg-bg p-3">
                <div className="text-xs text-muted">{SECTION_LABEL[s]}</div>
                <div className="text-2xl font-extrabold">{result.sections[s].score}</div>
                <div className="text-[11px] text-muted">{result.sections[s].correct}/{result.sections[s].total} câu</div>
              </div>
            ))}
          </div>
          {loadWarning}
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            <button disabled={loading} onClick={start} className="btn btn-primary"><RotateCcw size={16} /> {loading ? "Đang tạo đề…" : "Làm đề mới"}</button>
            <button disabled={loading} onClick={() => { setLoadFailed(false); setQs(null); }} className="btn btn-ghost">Chọn cấp khác</button>
            <Link href="/on-tap" className="btn btn-ghost">Ôn tập</Link>
          </div>
        </div>
        <div className="card p-5">
          {level === 7 && <><AdvancedScope /><AdvancedPractice /></>}
          <div className="font-bold mb-3">Xem lại bài làm</div>
          <div className="space-y-3">
            {qs.map((q, k) => {
              const ok = isCorrect(q, answers[q.id]);
              const missed = answers[q.id]?.trim() && !ok && (q.kind === "read-fill" || q.kind === "write-hanzi")
                ? poolWords.find((w) => w.hz === q.answer) : undefined;
              const audioPy = q.audioPy ?? (q.audio && /\p{Script=Han}/u.test(q.audio) ? pinyin(q.audio) : null);
              const textPy = q.textPy ?? (q.text && /\p{Script=Han}/u.test(q.text) ? pinyin(q.text) : null);
              const ansPy = q.answerPy ?? (/\p{Script=Han}/u.test(q.answer) ? pinyin(q.answer) : null);
              return (
                <div key={q.id} className={`rounded-xl border p-3 text-sm ${ok ? "border-jade/40 bg-jade-soft/40" : "border-danger/40 bg-danger-soft/40"}`}>
                  <div className="flex items-center gap-2 font-semibold">{ok ? <Check size={15} className="text-jade" /> : <X size={15} className="text-danger" />} Câu {k + 1} · {KIND_LABEL[q.kind]}</div>
                  {q.audio && (
                    <div className="mt-1">
                      <button onClick={() => speak(q.audio!)} className="han-sans text-base inline-flex items-center gap-1"><Volume2 size={14} className="text-primary" /> {dzh(q.audio)}</button>
                      {audioPy && <div className="text-xs text-muted">{audioPy}</div>}
                    </div>
                  )}
                  {q.text && (
                    <div className="mt-1">
                      <div className="han-sans">{dzh(q.text)}</div>
                      {q.prompt && <p className="font-bold">{dzh(q.prompt)}</p>}
                      {textPy && <div className="text-xs text-muted">{textPy}</div>}
                    </div>
                  )}
                  <div className="mt-1">
                    Bạn chọn: <b className="han-sans">{answers[q.id]?.trim() ? dzh(answers[q.id]) : "Bỏ trống"}</b> · Đáp án: <b className="han-sans text-jade">{dzh(q.answer)}</b>
                    {ansPy && <span className="text-xs text-muted ml-1">({ansPy})</span>}
                  </div>
                  {missed && (
                    <button className="btn btn-ghost text-xs mt-2" disabled={!!cards[`w:${missed.id}`]}
                      onClick={() => addToReview(`w:${missed.id}`)}>
                      {cards[`w:${missed.id}`] ? "Đã có trong lịch ôn" : `Thêm ${dzh(missed.hz)} vào lịch ôn`}
                    </button>
                  )}
                  {q.explain && <div className="text-xs text-muted mt-0.5 han-sans">{dzh(q.explain)}</div>}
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
  const requestSubmit = () => {
    const missing = qs.filter((item) => !answers[item.id]?.trim()).length;
    if (!missing || confirm(`Còn ${missing} câu chưa làm. Nộp bài?`)) submit();
  };
  const setAns = (v: string) => setAnswers((a) => ({ ...a, [q.id]: v }));
  const playCount = plays[q.id] ?? 0;
  const remainingPlays = Math.max(0, MAX_PLAYS - playCount);
  const play = () => {
    if (!q.audio || playCount >= MAX_PLAYS) return;
    setPlays((p) => ({ ...p, [q.id]: (p[q.id] ?? 0) + 1 }));
    speak(q.audio, { rate: 0.85 });
  };
  const b = built[q.id] ?? [];

  return (
    <div className="space-y-4">
      <div className="card p-3 flex flex-wrap items-center gap-3 sticky top-[4.25rem] z-30">
        <span className="font-extrabold">{levelLabel(level)}</span>
        <div className="flex gap-1">
          {SECTIONS.map((s) => {
            const first = qs.findIndex((x) => x.section === s);
            if (first < 0) return null;
            const I = SECTION_ICON[s];
            return <button key={s} onClick={() => goToQuestion(first, true)} className={`pill !py-1.5 ${q.section === s ? "bg-primary text-on-primary" : "bg-bg-soft"}`}><I size={13} /> {SECTION_LABEL[s].split(" ")[0]}</button>;
          })}
        </div>
        <span className={`ml-auto pill !py-1.5 tabular-nums ${left < 120 ? "bg-danger text-white" : "bg-gold-soft"}`} data-testid="mock-timer"><Clock size={13} /> {fmt(left)}</span>
        <button onClick={requestSubmit} className="btn btn-primary !py-1.5 text-sm"><Send size={14} /> Nộp bài</button>
      </div>

      <div className="card p-5 md:p-8" key={q.id}>
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
          <span>{SECTION_LABEL[q.section]} · {KIND_LABEL[q.kind]}</span>
          <span>Câu {i + 1}/{qs.length}</span>
        </div>

        <div className="py-6 text-center space-y-3">
          {q.audio && (
            <div>
              <button type="button" onClick={play} disabled={remainingPlays <= 0} className="w-20 h-20 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg mx-auto disabled:opacity-40" aria-label="Nghe">
                <Volume2 size={34} />
              </button>
              <div className="text-xs text-muted mt-2" data-testid="mock-plays-left">
                {remainingPlays > 0 ? `Còn ${remainingPlays} lượt nghe` : "Đã hết lượt nghe câu này"}
              </div>
            </div>
          )}
          {q.prompt && <p className="font-bold text-left" data-testid="inference">{dzh(q.prompt)}</p>}
          {q.kind === "write-hanzi" && <div className="text-3xl font-bold">{q.hint}</div>}
          {q.text && <div className={`${q.kind === "read-passage" ? "text-left han-sans text-lg leading-relaxed" : q.kind.startsWith("listen") || q.kind.startsWith("write") ? "text-xl font-semibold" : "han-sans text-2xl"}`}>{q.kind === "listen-tf" || q.kind === "write-order" || q.kind === "write-hanzi" ? q.text : dzh(q.text)}</div>}
        </div>

        {q.options && (
          <div className={`grid gap-2 ${q.options.length === 2 ? "grid-cols-2 max-w-sm mx-auto" : "sm:grid-cols-2"}`}>
            {q.options.map((o, k) => (
              <button key={o + k} onClick={() => setAns(o)} className={`rounded-2xl border-2 px-4 py-3 text-left transition flex gap-3 items-center ${answers[q.id] === o ? "border-primary bg-primary-soft/60" : "border-border hover:border-primary/50"}`}>
                <span className="kbd shrink-0">{String.fromCharCode(65 + k)}</span>
                <span className={/\p{Script=Han}/u.test(o) ? "han-sans text-lg" : "text-[15px]"}>{/\p{Script=Han}/u.test(o) ? dzh(o) : o}</span>
              </button>
            ))}
          </div>
        )}

        {q.kind === "write-order" && q.tokens && (
          <div className="space-y-3">
            <div className="min-h-[60px] rounded-2xl border-2 border-dashed border-border p-3 flex flex-wrap gap-2">
              {b.map((k, j) => <button key={j} onClick={() => { const nb = b.filter((_, x) => x !== j); setBuilt((m) => ({ ...m, [q.id]: nb })); setAns(nb.map((x) => q.tokens![x]).join("")); }} className="han-sans text-xl px-3 py-1.5 rounded-xl bg-primary text-on-primary">{dzh(q.tokens![k])}</button>)}
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {q.tokens.map((t, k) => <button key={k} disabled={b.includes(k)} onClick={() => { const nb = [...b, k]; setBuilt((m) => ({ ...m, [q.id]: nb })); setAns(nb.map((x) => q.tokens![x]).join("")); }} className="han-sans text-xl px-3 py-1.5 rounded-xl border-2 border-border bg-surface hover:border-primary disabled:opacity-25" data-testid="mock-token">{dzh(t)}</button>)}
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
          <button disabled={i === 0} onClick={() => goToQuestion(i - 1, true)} className="btn btn-ghost"><ChevronLeft size={16} /> Câu trước</button>
          {i < qs.length - 1 ? <button onClick={() => goToQuestion(i + 1, true)} className="btn btn-primary">Câu sau <ChevronRight size={16} /></button>
            : <button onClick={requestSubmit} className="btn btn-gold"><Send size={16} /> Nộp bài</button>}
        </div>
      </div>

      <div className="card p-3 flex flex-wrap gap-1.5" aria-label="Danh sách câu">
        {qs.map((x, k) => (
          <button key={x.id} onClick={() => goToQuestion(k, true)} className={`w-8 h-8 rounded-lg text-xs font-bold ${k === i ? "bg-primary text-on-primary" : answers[x.id]?.trim() ? "bg-jade-soft text-jade" : "bg-bg-soft text-muted"}`}>{k + 1}</button>
        ))}
      </div>
    </div>
  );
}
