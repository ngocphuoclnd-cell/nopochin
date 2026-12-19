"use client";
import { useEffect, useRef, useState } from "react";
import { Volume2, Check, X as XIcon, ArrowRight } from "lucide-react";
import type { Question } from "@/lib/quiz";
import { QTYPE_LABEL, meaningOf, checkOrder } from "@/lib/quiz";
import { checkPinyin } from "@/lib/pinyin";
import { speak } from "@/lib/tts";
import { useProgress } from "@/store/progress";
import { TonePinyin, ToneHanzi, useHz } from "@/components/common/Tone";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { commitTrailingPinyin } from "@/lib/ime";
import { ImeCandidateInput } from "./ImeCandidateInput";
import type { Word } from "@/lib/types";

export interface QuizResult { correct: number; total: number; wrong: Word[] }

const TONE_MARK: Record<string, string> = { "1": "ˉ", "2": "ˊ", "3": "ˇ", "4": "ˋ", "5": "·" };

export function QuizRunner({ questions, onComplete }: { questions: Question[]; onComplete: (r: QuizResult) => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<null | "right" | "wrong" | "almost">(null);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState<Word[]>([]);
  const [built, setBuilt] = useState<number[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const showPinyin = useProgress((s) => s.settings.showPinyin);
  const addXp = useProgress((s) => s.addXp);
  const logAnswer = useProgress((s) => s.logAnswer);
  const hz = useHz();
  const q = questions[i];

  useEffect(() => {
    if (!q) return;
    if (q.type === "audio2zh" || q.type === "dictation") setTimeout(() => speak(q.word.hz), 250);
    if (q.type === "pinyin" || q.type === "dictation") setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 100);
  }, [i, q]);

  const finishAnswer = (ok: boolean, almost = false) => {
    setStatus(ok ? "right" : almost ? "almost" : "wrong");
    logAnswer(ok);
    if (ok) { setCorrect((c) => c + 1); addXp(2); }
    else setWrong((w) => (w.some((x) => x.id === q.word.id) ? w : [...w, q.word]));
    if (q.type !== "audio2zh" && q.type !== "dictation") speak(q.word.hz);
  };

  const choose = (opt: string) => {
    if (status) return;
    setPicked(opt);
    finishAnswer(opt === q.answer);
  };

  const submitTyped = (overrideVal?: string) => {
    const raw = overrideVal ?? typed;
    if (status || !raw.trim()) return;
    const v = q.type === "dictation" ? commitTrailingPinyin(raw, { targetWord: q.word, pool: q.pool ?? [q.word] }).trim() : raw.trim();
    if (v !== typed) setTyped(v);
    if (/\p{Script=Han}/u.test(v)) return finishAnswer(v === q.word.hz || v === q.word.tr);
    const r = checkPinyin(v, q.word.py);
    finishAnswer(r === "exact", r === "tone-wrong");
  };

  const submitIme = (finalHanzi?: string) => {
    const val = (finalHanzi ?? typed).trim();
    if (status || !val) return;
    setTyped(val);
    finishAnswer(val === q.word.hz || val === q.word.tr);
  };

  const submitOrder = () => {
    if (status || !q.tokens || built.length !== q.tokens.length) return;
    finishAnswer(checkOrder(built.map((k) => q.tokens![k]), q.answer));
  };

  const next = () => {
    if (i + 1 >= questions.length) {
      onComplete({ correct, total: questions.length, wrong });
    } else {
      setPicked(null); setTyped(""); setStatus(null); setBuilt([]);
      setI(i + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      const typing = (e.target as HTMLElement)?.tagName === "INPUT";
      if (e.key === "Enter") {
        if (status) {
          e.preventDefault();
          next();
          return;
        }
        if (q?.type === "typing" || q?.type === "dictation") return;
        e.preventDefault();
        if (typing) submitTyped();
        else if (q?.type === "order") submitOrder();
        return;
      }
      if (typing || status || !q?.options) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) choose(q.options[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!q) return null;
  const w = q.word;
  const isMC = !!q.options;

  const optionLabel = (opt: string) => {
    if (q.type === "zh2vi") return <span className="text-[15px]">{opt}</span>;
    if (q.type === "tone") return <span className="text-lg font-bold tracking-wider">{opt.split("-").map((t) => `${TONE_MARK[t]}${t}`).join("  ")}</span>;
    const ow = opt === w.hz ? w : undefined;
    return <span className="han-sans text-2xl">{ow ? hz(ow) : opt}</span>;
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-2.5 rounded-full bg-bg-soft overflow-hidden">
          <div className="h-full bg-gold rounded-full transition-all" style={{ width: `${(i / questions.length) * 100}%` }} />
        </div>
        <div className="text-xs font-bold text-muted tabular-nums">{i + 1}/{questions.length}</div>
      </div>

      <div key={q.id} className="card p-5 md:p-8 animate-pop">
        <div className="text-[11px] font-bold tracking-[0.18em] text-primary uppercase">{QTYPE_LABEL[q.type]}</div>

        {/* PROMPT */}
        <div className="min-h-[150px] flex flex-col items-center justify-center text-center py-4">
          {(q.type === "zh2vi" || q.type === "pinyin") && (
            <>
              <div className="han text-6xl md:text-7xl font-bold">{hz(w)}</div>
              {q.type === "zh2vi" && showPinyin && <div className="text-lg text-muted mt-2">{w.py}</div>}
            </>
          )}
          {(q.type === "vi2zh" || q.type === "typing") && (
            <>
              <div className="text-2xl md:text-3xl font-extrabold max-w-xl">{meaningOf(w)}</div>
              {w.hv && <div className="text-sm text-muted mt-2">Gợi ý Hán Việt: <b className="uppercase">{w.hv}</b></div>}
              {q.type === "typing" && (
                <div className="text-xs text-muted mt-2">
                  Gõ Pinyin không dấu để mở thanh chọn chữ Hán đồng âm ({[...w.hz].length} chữ)
                </div>
              )}
            </>
          )}
          {(q.type === "audio2zh" || q.type === "dictation") && (
            <button onClick={() => speak(w.hz)} className="w-24 h-24 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg hover:scale-105 transition">
              <Volume2 size={40} />
            </button>
          )}
          {q.type === "dictation" && (
            <div className="flex gap-3 mt-3 text-xs">
              <button onClick={() => speak(w.hz, { rate: 0.6 })} className="text-muted hover:text-primary">🐢 Nghe chậm</button>
            </div>
          )}
          {q.type === "tone" && (
            <>
              <div className="han text-6xl font-bold">{hz(w)}</div>
              <div className="text-2xl text-muted mt-2 tracking-wide">{q.prompt}</div>
              <button onClick={() => speak(w.hz)} className="mt-3 text-sm text-primary inline-flex items-center gap-1"><Volume2 size={15} /> Nghe</button>
            </>
          )}
          {q.type === "cloze" && (
            <>
              <div className="han-sans text-2xl md:text-3xl leading-relaxed">{q.prompt ?? "＿＿"}</div>
              <div className="text-sm text-muted mt-2">{w.ex?.[0]?.vi ?? w.ex?.[0]?.en ?? meaningOf(w)}</div>
            </>
          )}
          {q.type === "order" && (
            <>
              <div className="text-xl md:text-2xl font-bold max-w-xl">{q.prompt}</div>
              <div className="text-sm text-muted mt-2">Bấm các từ theo đúng thứ tự để tạo câu tiếng Trung</div>
            </>
          )}
        </div>

        {/* ANSWER AREA */}
        {q.type === "order" && q.tokens ? (
          <div className="space-y-4">
            <div className={`min-h-[64px] rounded-2xl border-2 border-dashed p-3 flex flex-wrap gap-2 items-center ${status === "right" ? "border-jade bg-jade-soft" : status === "wrong" ? "border-danger bg-danger-soft" : "border-border"}`} data-testid="order-built">
              {built.length === 0 && <span className="text-sm text-muted">Câu của bạn sẽ hiện ở đây</span>}
              {built.map((k, j) => (
                <button key={j} disabled={!!status} onClick={() => setBuilt((b) => b.filter((_, x) => x !== j))} className="han-sans text-xl px-3 py-1.5 rounded-xl bg-primary text-on-primary">{q.tokens![k]}</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {q.tokens.map((t, k) => (
                <button key={k} disabled={!!status || built.includes(k)} onClick={() => setBuilt((b) => [...b, k])} className="han-sans text-xl px-3 py-1.5 rounded-xl border-2 border-border bg-surface hover:border-primary disabled:opacity-25 transition" data-testid="order-token">{t}</button>
              ))}
            </div>
            <div className="flex justify-center gap-2">
              <button disabled={!!status || !built.length} onClick={() => setBuilt((b) => b.slice(0, -1))} className="btn btn-ghost !py-2">⌫ Xóa</button>
              <button disabled={!!status || built.length !== q.tokens.length} onClick={submitOrder} className="btn btn-primary !py-2">Kiểm tra</button>
            </div>
          </div>
        ) : isMC ? (
          <div className="grid sm:grid-cols-2 gap-3">
            {q.options!.map((opt, idx) => {
              const isAns = opt === q.answer;
              const isPicked = opt === picked;
              const cls = !status
                ? "border-border hover:border-primary hover:bg-primary-soft/40"
                : isAns
                  ? "border-jade bg-jade-soft"
                  : isPicked
                    ? "border-danger bg-danger-soft animate-shake"
                    : "border-border opacity-60";
              return (
                <button key={opt + idx} onClick={() => choose(opt)} disabled={!!status} className={`relative rounded-2xl border-2 px-4 py-3 min-h-[64px] text-left flex items-center gap-3 transition ${cls}`}>
                  <span className="kbd shrink-0">{idx + 1}</span>
                  {optionLabel(opt)}
                  {status && isAns && <Check className="ml-auto text-jade" size={20} />}
                  {status && isPicked && !isAns && <XIcon className="ml-auto text-danger" size={20} />}
                </button>
              );
            })}
          </div>
        ) : q.type === "typing" ? (
          <ImeCandidateInput
            pool={q.pool ?? [w]}
            presetCandidates={q.candidates}
            targetWord={w}
            value={typed}
            onChange={setTyped}
            onSubmit={submitIme}
            disabled={!!status}
          />
        ) : q.type === "dictation" ? (
          <div className="flex items-start gap-2 max-w-xl mx-auto">
            <ChineseImeInput
              wrapperClassName="flex-1 min-w-0"
              value={typed}
              onChange={setTyped}
              commitFirstOnEnter
              enableChinesePunctuation={false}
              disabled={!!status}
              targetWord={w}
              pool={q.pool ?? [w]}
              onEnterSubmit={(v) => submitTyped(v)}
              inputTestId="dictation-ime-input"
              placeholder="Gõ pinyin không dấu chọn chữ Hán (hoặc bấm Shift gõ ni3hao3)…"
              className={`w-full rounded-2xl border-2 px-4 py-3 text-lg han-sans bg-surface outline-none ${status === "right" ? "border-jade" : status === "wrong" ? "border-danger" : status === "almost" ? "border-gold" : "border-border focus:border-primary"}`}
            />
            <button onClick={() => submitTyped()} disabled={!!status} className="btn btn-primary !py-3.5 shrink-0">Kiểm tra</button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={!!status}
              placeholder="Gõ pinyin kèm số thanh, vd: xue2xi2"
              className={`flex-1 min-w-0 rounded-2xl border-2 px-4 py-3 text-lg bg-surface outline-none ${status === "right" ? "border-jade" : status === "wrong" ? "border-danger" : status === "almost" ? "border-gold" : "border-border focus:border-primary"}`}
              autoComplete="off" autoCapitalize="off" spellCheck={false}
            />
            <button onClick={() => submitTyped()} disabled={!!status} className="btn btn-primary">Kiểm tra</button>
          </div>
        )}

        {/* FEEDBACK */}
        {status && (
          <div className={`mt-5 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between animate-pop ${status === "right" ? "bg-jade-soft" : status === "almost" ? "bg-gold-soft" : "bg-danger-soft"}`}>
            <div>
              <div className={`font-extrabold ${status === "right" ? "text-jade" : status === "almost" ? "text-ink" : "text-danger"}`}>
                {status === "right" ? "Chính xác! +2 XP" : status === "almost" ? "Gần đúng — sai thanh điệu" : "Chưa đúng"}
              </div>
              {q.type === "order" ? (
                <div className="han-sans text-2xl mt-1">{q.answer}</div>
              ) : (
              <div className="flex items-baseline gap-3 flex-wrap mt-1">
                <ToneHanzi hz={hz(w)} py={w.py} className="han text-3xl font-bold" />
                <TonePinyin py={w.py} className="text-lg" />
                {w.hv && <span className="text-xs uppercase text-muted">{w.hv}</span>}
              </div>
              )}
              {q.type !== "order" && <div className="text-sm text-muted">{meaningOf(w)}</div>}
            </div>
            <div className="flex gap-2">
              <button onClick={() => speak(q.type === "order" ? q.answer : w.hz)} className="btn btn-ghost !px-3"><Volume2 size={16} /></button>
              <button onClick={next} className="btn btn-primary">Tiếp tục <ArrowRight size={16} /></button>
            </div>
          </div>
        )}
      </div>
      <div className="hidden md:flex justify-center gap-4 mt-3 text-xs text-muted">
        {isMC && <span><span className="kbd">1</span>–<span className="kbd">4</span> Chọn</span>}
        <span><span className="kbd">Enter</span> {status ? "Tiếp tục" : "Kiểm tra"}</span>
      </div>
    </div>
  );
}
