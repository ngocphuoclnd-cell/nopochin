"use client";
import { speakWord } from "@/lib/pinyinAudio";
import { useEffect, useRef, useState } from "react";
import { Volume2, Check, X as XIcon, ArrowRight, Eye, EyeOff, Gauge } from "lucide-react";
import type { Question } from "@/lib/quiz";
import { QTYPE_LABEL, meaningOf, checkOrder } from "@/lib/quiz";
import { checkPinyin, redupNeutralPinyin, stripTones } from "@/lib/pinyin";
import { speak } from "@/lib/tts";
import { useProgress } from "@/store/progress";
import { TonePinyin, ToneHanzi, useDisplayZh, useHz } from "@/components/common/Tone";
import { equivHanzi } from "@/lib/trad";
import { ToneContour } from "@/components/tools/ToneContour";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { commitTrailingPinyin } from "@/lib/ime";
import { ImeCandidateInput } from "./ImeCandidateInput";
import type { Word } from "@/lib/types";

export interface QuizResult { correct: number; total: number; wrong: Word[] }

const TONE_MARK: Record<string, string> = { "1": "ˉ", "2": "ˊ", "3": "ˇ", "4": "ˋ", "5": "·" };
const TONE_SHORT_VI: Record<string, string> = {
  "1": "Thanh 1 (ˉ ngang)",
  "2": "Thanh 2 (ˊ sắc)",
  "3": "Thanh 3 (ˇ hỏi)",
  "4": "Thanh 4 (ˋ xuống)",
  "5": "Thanh nhẹ (·)",
};

const NEUTRAL_COMPOUND_PY: Record<string, string[]> = {
  谢谢: ["xiè", "xie"],
  不客气: ["bú", "kè", "qi"],
  对不起: ["duì", "bu", "qǐ"],
  没关系: ["méi", "guān", "xi"],
  妈妈: ["mā", "ma"],
  爸爸: ["bà", "ba"],
  哥哥: ["gē", "ge"],
  姐姐: ["jiě", "jie"],
  弟弟: ["dì", "di"],
  妹妹: ["mèi", "mei"],
  东西: ["dōng", "xi"],
  先生: ["xiān", "sheng"],
  朋友: ["péng", "you"],
  名字: ["míng", "zi"],
  妻子: ["qī", "zi"],
  告诉: ["gào", "su"],
  意思: ["yì", "si"],
  喜欢: ["xǐ", "huan"],
  漂亮: ["piào", "liang"],
  认识: ["rèn", "shi"],
  知道: ["zhī", "dao"],
  早上: ["zǎo", "shang"],
  晚上: ["wǎn", "shang"],
};

function applyNeutralToArray(hanStr: string, arr: string[]): string[] {
  const out = [...arr];
  if (NEUTRAL_COMPOUND_PY[hanStr] && NEUTRAL_COMPOUND_PY[hanStr].length === out.length) {
    return [...NEUTRAL_COMPOUND_PY[hanStr]];
  }
  const chars = [...hanStr];
  for (const [kw, kwPy] of Object.entries(NEUTRAL_COMPOUND_PY)) {
    const kwChars = [...kw];
    for (let i = 0; i <= chars.length - kwChars.length; i++) {
      if (chars.slice(i, i + kwChars.length).join("") === kw) {
        kwPy.forEach((p, k) => { if (out[i + k]) out[i + k] = p; });
      }
    }
  }
  if (chars.length === 2 && chars[0] === chars[1] && out.length === 2) {
    const redup = redupNeutralPinyin(hanStr, out.join(" ")).split(" ");
    if (redup.length === 2) return redup;
  }
  void stripTones;
  return out;
}

type PinyinArrayFn = (text: string, opts: { type: "array" }) => string[];
let cachedQuizPy: PinyinArrayFn | null = null;

/** Hiển thị câu hoặc cụm chữ Hán kèm ruby Pinyin phía trên (tải lười pinyin-pro khi bật Pinyin) */
function HanziWithRuby({ text, fullZh, showPy, reading }: { text: string; fullZh?: string; showPy: boolean; reading?: string[] }) {
  const [pyFn, setPyFn] = useState<PinyinArrayFn | null>(() => cachedQuizPy);
  useEffect(() => {
    if (!showPy || pyFn || reading) return;
    let active = true;
    import("pinyin-pro")
      .then((m) => {
        cachedQuizPy = m.pinyin as unknown as PinyinArrayFn;
        if (active) setPyFn(() => cachedQuizPy);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showPy, pyFn, reading]);

  if (!showPy || (!reading && !pyFn)) return <>{text}</>;
  const chars = [...text];
  const refChars = fullZh && [...fullZh].length === chars.length ? [...fullZh] : chars;
  const hanOnly = refChars.filter((c) => /\p{Script=Han}/u.test(c)).join("");
  const hanPy = reading ?? (hanOnly && pyFn ? applyNeutralToArray(hanOnly, pyFn(hanOnly, { type: "array" })) : []);
  let hi = 0;
  return (
    <span className="leading-[2.3]">
      {chars.map((ch, idx) => {
        const refCh = refChars[idx];
        const refIsHan = /\p{Script=Han}/u.test(refCh);
        const py = refIsHan ? (hanPy[hi++] ?? "") : "";
        if (/\p{Script=Han}/u.test(ch)) {
          return (
            <ruby key={idx} className="mx-[0.5px]">
              {ch}
              <rt>{py}</rt>
            </ruby>
          );
        }
        return <span key={idx}>{ch}</span>;
      })}
    </span>
  );
}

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
  const [pyAid, setPyAid] = useState<boolean | null>(null);
  const effectivePy = pyAid ?? showPinyin;
  const addXp = useProgress((s) => s.addXp);
  const logAnswer = useProgress((s) => s.logAnswer);
  const hz = useHz();
  const dzh = useDisplayZh();
  const q = questions[i];

  useEffect(() => {
    if (!q) return;
    if (q.type === "audio2zh" || q.type === "dictation") setTimeout(() => speakWord(q.word), 250);
    if (q.type === "pinyin") setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 100);
  }, [i, q]);

  const finishAnswer = (ok: boolean, almost = false) => {
    setStatus(ok ? "right" : almost ? "almost" : "wrong");
    logAnswer(ok);
    if (ok) { setCorrect((c) => c + 1); addXp(2); }
    else setWrong((w) => (w.some((x) => x.id === q.word.id) ? w : [...w, q.word]));
    if (q.type !== "audio2zh" && q.type !== "dictation") speakWord(q.word);
  };

  const choose = (opt: string) => {
    if (status) return;
    setPicked(opt);
    finishAnswer(opt === q.answer);
  };

  const submitTyped = (overrideVal?: string) => {
    const raw = overrideVal ?? typed;
    const trimmed = raw.trim();
    if (status || !trimmed) return;
    if (q.type === "pinyin") {
      if (/\p{Script=Han}/u.test(trimmed)) {
        inputRef.current?.focus();
        return;
      }
      const result = checkPinyin(trimmed.normalize("NFC"), q.word.py);
      return finishAnswer(result === "exact", result === "tone-wrong");
    }
    if (q.type !== "dictation") return;
    // Nếu người học gõ Pinyin kèm số thanh (vd "ni3 hao3") hoặc dấu thanh ở chế độ 英, chấm thẳng Pinyin để giữ chính xác phản hồi thanh điệu
    const isExplicitPinyin =
      !/\p{Script=Han}/u.test(trimmed) &&
      (/[1-5]/.test(trimmed) || /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(trimmed));
    const v =
      !isExplicitPinyin
        ? commitTrailingPinyin(trimmed, { pool: q.pool && q.pool.length > 1 ? q.pool : undefined }).trim()
        : trimmed;
    if (v !== typed) setTyped(v);
    if (/\p{Script=Han}/u.test(v)) return finishAnswer(equivHanzi(v, q.word.hz) || (q.word.tr ? equivHanzi(v, q.word.tr) : false));
    const r = checkPinyin(v, q.word.py);
    finishAnswer(r === "exact", r === "tone-wrong");
  };

  const submitIme = (finalHanzi?: string) => {
    const val = (finalHanzi ?? typed).trim();
    if (status || !val) return;
    setTyped(val);
    finishAnswer(equivHanzi(val, q.word.hz) || (q.word.tr ? equivHanzi(val, q.word.tr) : false));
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
      if (n >= 1 && n <= q.options.length) {
        choose(q.options[n - 1]);
        return;
      }
      if (q.type === "tone") {
        const letterIdx = "abcd".indexOf(e.key.toLowerCase());
        if (letterIdx >= 0 && letterIdx < q.options.length) choose(q.options[letterIdx]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!q) return null;
  const w = q.word;
  const isMC = !!q.options;
  const showPyToggle = q.type === "cloze" || q.type === "order" || q.type === "zh2vi";

  const optionLabel = (opt: string) => {
    if (q.type === "zh2vi") return <span className="text-[15px]">{opt}</span>;
    if (q.type === "tone") {
      const parts = opt.split("-");
      const nums = parts.map(Number);
      if (parts.length === 1) {
        return (
          <span className="flex min-w-0 flex-wrap items-center justify-between gap-2 flex-1">
            <span className={`text-base font-extrabold t${parts[0]}`}>{TONE_SHORT_VI[parts[0]] ?? `Thanh ${parts[0]}`}</span>
            <ToneContour tones={nums} width={48} height={24} />
          </span>
        );
      }
      return (
        <span className="flex min-w-0 flex-wrap items-center justify-between gap-2 flex-1">
          <span className="text-base font-extrabold">
            {parts.map((t, idx) => (
              <span key={idx} className={`t${t}`}>
                {idx > 0 && <span className="text-muted mx-1">→</span>}
                Thanh {t === "5" ? "nhẹ" : t} ({TONE_MARK[t]})
              </span>
            ))}
          </span>
          <ToneContour tones={nums} width={60} height={24} />
        </span>
      );
    }
    const ow = opt === w.hz ? w : q.pool?.find((x) => x.hz === opt);
    const displayHz = ow ? hz(ow) : opt;
    const showOptPyBefore = !status && q.type === "cloze" && effectivePy && ow;
    return (
      <span className="min-w-0 flex-1">
        <span className="han-sans text-2xl block leading-snug">{displayHz}</span>
        {showOptPyBefore && <span className="block text-xs text-muted">{ow.py}</span>}
        {status && ow && (
          <span className="block text-xs text-muted whitespace-normal">
            {ow.py} · {meaningOf(ow)}
          </span>
        )}
      </span>
    );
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
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold tracking-[0.18em] text-primary uppercase">{QTYPE_LABEL[q.type]}</div>
          {showPyToggle && (
            <button
              type="button"
              onClick={() => setPyAid(!effectivePy)}
              className="pill bg-bg-soft hover:bg-primary-soft text-muted hover:text-primary !text-[11px] !py-1 !px-2.5 transition"
            >
              {effectivePy ? <Eye size={12} /> : <EyeOff size={12} />} Pinyin
            </button>
          )}
        </div>

        {/* PROMPT */}
        <div className="min-h-[150px] flex flex-col items-center justify-center text-center py-4">
          {(q.type === "zh2vi" || q.type === "pinyin") && (
            <>
              <div className="han text-6xl md:text-7xl font-bold">{hz(w)}</div>
              {q.type === "zh2vi" && effectivePy && <div className="text-lg text-muted mt-2">{w.py}</div>}
              {q.type === "pinyin" && (
                <div className="text-xs text-muted mt-2">
                  Nghĩa: <b className="text-ink">{meaningOf(w)}</b> · Gõ Pinyin có dấu hoặc kèm số thanh 1–4
                </div>
              )}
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
            <>
              <button
                onClick={() => speakWord(w)}
                aria-label="Nghe phát âm từ vựng"
                className="w-24 h-24 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg hover:scale-105 transition"
              >
                <Volume2 size={40} />
              </button>
              <div className="flex gap-3 mt-3 text-xs">
                <button onClick={() => speakWord(w, 0.6)} className="inline-flex items-center gap-1 text-muted hover:text-primary"><Gauge size={13} /> Nghe chậm</button>
              </div>
            </>
          )}
          {q.type === "tone" && (
            <>
              <div className="han text-6xl font-bold">{hz(w)}</div>
              <div className="text-2xl text-muted mt-2 tracking-wide">{q.prompt}</div>
              <div className="text-xs text-muted mt-1">{meaningOf(w)}</div>
              <button onClick={() => speakWord(w)} className="mt-3 text-sm text-primary inline-flex items-center gap-1"><Volume2 size={15} /> Nghe phát âm</button>
            </>
          )}
          {q.type === "cloze" && (
            <>
              <div className="han-sans text-2xl md:text-3xl leading-relaxed">
                <HanziWithRuby text={dzh(q.prompt ?? "＿＿")} reading={q.sentencePy} fullZh={q.fullZh ? dzh(q.fullZh) : undefined} showPy={effectivePy} />
              </div>
              <div className="text-sm text-muted mt-2">{w.ex?.[0]?.vi ?? w.ex?.[0]?.en ?? meaningOf(w)}</div>
            </>
          )}
          {q.type === "order" && (
            <>
              <div className="text-xl md:text-2xl font-bold max-w-xl">{q.prompt}</div>
              <div className="text-sm text-muted mt-2">Chạm vào các thẻ từ theo đúng thứ tự (chạm từ để nghe phát âm)</div>
            </>
          )}
        </div>

        {/* ANSWER AREA */}
        {q.type === "order" && q.tokens ? (
          <div className="space-y-4">
            <div className={`min-h-[64px] rounded-2xl border-2 border-dashed p-3 flex flex-wrap gap-2 items-center ${status === "right" ? "border-jade bg-jade-soft" : status === "wrong" ? "border-danger bg-danger-soft" : "border-border"}`} data-testid="order-built">
              {built.length === 0 && <span className="text-sm text-muted">Câu của bạn sẽ hiện ở đây</span>}
              {built.map((k, j) => (
                <button key={j} disabled={!!status} onClick={() => setBuilt((b) => b.filter((_, x) => x !== j))} className="han-sans text-xl px-3 py-1.5 rounded-xl bg-primary text-on-primary">
                  {dzh(q.tokens![k])}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {q.tokens.map((t, k) => (
                <button
                  key={k}
                  disabled={!!status || built.includes(k)}
                  onClick={() => {
                    if (t === w.hz) speakWord(w);
                    else speak(t);
                    setBuilt((b) => [...b, k]);
                  }}
                  className="han-sans text-xl px-3 py-1.5 rounded-xl border-2 border-border bg-surface hover:border-primary disabled:opacity-25 transition"
                  data-testid="order-token"
                >
                  <HanziWithRuby text={dzh(t)} reading={q.tokenPy?.[k]} showPy={effectivePy} />
                </button>
              ))}
            </div>
            <div className="flex justify-center gap-2">
              <button disabled={!!status || !built.length} onClick={() => setBuilt((b) => b.slice(0, -1))} className="btn btn-ghost !py-2">⌫ Xóa</button>
              <button disabled={!!status || built.length !== q.tokens.length} onClick={submitOrder} className="btn btn-primary !py-2">Kiểm tra</button>
            </div>
          </div>
        ) : isMC ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              const badgeLabel = q.type === "tone" ? String.fromCharCode(65 + idx) : String(idx + 1);
              return (
                <button key={opt + idx} onClick={() => choose(opt)} disabled={!!status} className={`relative min-w-0 [overflow-wrap:anywhere] rounded-2xl border-2 px-4 py-3 min-h-[64px] text-left flex items-center gap-3 transition ${cls}`}>
                  <span className="kbd shrink-0">{badgeLabel}</span>
                  {optionLabel(opt)}
                  {status && isAns && <Check className="ml-auto text-jade shrink-0" size={20} />}
                  {status && isPicked && !isAns && <XIcon className="ml-auto text-danger shrink-0" size={20} />}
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
          <div className="flex flex-col sm:flex-row sm:items-start gap-2 max-w-xl mx-auto">
            <ChineseImeInput
              wrapperClassName="w-full sm:flex-1 min-w-0"
              value={typed}
              onChange={setTyped}
              commitFirstOnEnter
              enableChinesePunctuation={false}
              disabled={!!status}
              pool={q.pool && q.pool.length > 1 ? q.pool : undefined}
              onEnterSubmit={(v) => submitTyped(v)}
              inputTestId="dictation-ime-input"
              placeholder="Gõ pinyin chọn chữ Hán (Shift: gõ ni3)"
              enPlaceholder="Chế độ 英: gõ Pinyin + số thanh 1-4 (vd: ni3, xie4 xie)"
              className={`w-full rounded-2xl border-2 px-4 py-3 text-lg placeholder:text-sm han-sans bg-surface outline-none ${status === "right" ? "border-jade" : status === "wrong" ? "border-danger" : status === "almost" ? "border-gold" : "border-border focus:border-primary"}`}
            />
            <button onClick={() => submitTyped()} disabled={!!status || !typed.trim()} className="btn btn-primary !py-3.5 w-full sm:w-auto shrink-0 justify-center">Kiểm tra</button>
          </div>
        ) : (
          <div className="space-y-2.5 max-w-xl mx-auto">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={!!status}
                placeholder="Gõ pinyin + số 1-4 (vd: ni3)"
                className={`flex-1 min-w-0 rounded-2xl border-2 px-4 py-3 text-lg bg-surface outline-none ${status === "right" ? "border-jade" : status === "wrong" ? "border-danger" : status === "almost" ? "border-gold" : "border-border focus:border-primary"}`}
                autoComplete="off" autoCapitalize="off" spellCheck={false}
              />
              <button onClick={() => submitTyped()} disabled={!!status || !typed.trim()} className="btn btn-primary shrink-0">Kiểm tra</button>
            </div>
            {!status && /\p{Script=Han}/u.test(typed) && (
              <p role="alert" className="text-sm text-danger">Hãy nhập Pinyin có dấu hoặc số thanh, ví dụ nǐ hǎo hoặc ni3 hao3. Bài này không nhận chữ Hán.</p>
            )}
            {!status && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
                <span className="text-muted">Chạm số thanh:</span>
                {([
                  ["1", "1 ˉ ngang"],
                  ["2", "2 ˊ sắc"],
                  ["3", "3 ˇ hỏi"],
                  ["4", "4 ˋ xuống"],
                ] as const).map(([num, label]) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setTyped((v) => v + num);
                      inputRef.current?.focus({ preventScroll: true });
                    }}
                    className="px-2.5 py-1 rounded-xl border border-border bg-surface hover:border-primary font-bold"
                  >
                    {label}
                  </button>
                ))}
                <span className="text-[11px] text-muted">(thanh nhẹ không cần số · ü gõ v)</span>
              </div>
            )}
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
                <div className="han-sans text-2xl mt-1"><HanziWithRuby text={dzh(q.answer)} reading={q.sentencePy} showPy={effectivePy} /></div>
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
              <button onClick={() => q.type === "order" ? speak(q.answer) : speakWord(w)} className="btn btn-ghost !px-3" aria-label="Nghe lại đáp án"><Volume2 size={16} /></button>
              <button onClick={next} className="btn btn-primary">Tiếp tục <ArrowRight size={16} /></button>
            </div>
          </div>
        )}
      </div>
      <div className="hidden md:flex justify-center gap-4 mt-3 text-xs text-muted">
        {isMC && <span><span className="kbd">{q.type === "tone" ? "A" : "1"}</span>–<span className="kbd">{q.type === "tone" ? "D" : "4"}</span> Chọn ngay</span>}
        {(!isMC || status) && <span><span className="kbd">Enter</span> {status ? "Tiếp tục" : "Kiểm tra"}</span>}
      </div>
    </div>
  );
}
