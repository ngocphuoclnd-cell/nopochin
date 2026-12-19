"use client";
import { useState } from "react";
import { CheckCircle2, ClipboardCheck, Eye, EyeOff, RotateCcw, Volume2 } from "lucide-react";
import { pinyin } from "pinyin-pro";
import { speak } from "@/lib/tts";
import { useProgress } from "@/store/progress";

interface Q { q: string; options: string[]; answer: number; explain: string }

function extractHan(s: string): string {
  return (s.match(/[\p{Script=Han}，。！？、]+/gu) ?? []).join(" ").trim();
}

function hanToPinyin(s: string): string {
  const segs = s.match(/\p{Script=Han}+/gu);
  if (!segs?.length) return "";
  return segs.map((x) => pinyin(x)).join(" · ");
}

export function GrammarQuiz({ slug, quiz }: { slug: string; quiz: Q[] }) {
  const [answers, setAnswers] = useState<(number | null)[]>(quiz.map(() => null));
  const globalPy = useProgress((s) => s.settings.showPinyin);
  const [localPy, setLocalPy] = useState<boolean | null>(null);
  const showPy = localPy ?? globalPy;
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const [rewarded, setRewarded] = useState(false);
  const done = answers.every((a) => a !== null);
  const correct = answers.filter((a, i) => a === quiz[i].answer).length;

  const pick = (qi: number, oi: number) => {
    if (answers[qi] !== null) return;
    const next = answers.map((a, i) => (i === qi ? oi : a));
    setAnswers(next);
    const chosenHan = extractHan(quiz[qi].options[quiz[qi].answer]);
    if (chosenHan) speak(chosenHan);
    if (next.every((a) => a !== null) && !rewarded) {
      const score = next.filter((a, i) => a === quiz[i].answer).length / quiz.length;
      recordQuiz(`g:${slug}`, score);
      addXp(5 + Math.round(score * 5));
      setRewarded(true);
    }
  };

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2">
          <ClipboardCheck size={15} /> Tự kiểm tra
        </div>
        <button
          type="button"
          onClick={() => setLocalPy(!showPy)}
          className="pill bg-bg-soft hover:bg-primary-soft text-muted hover:text-primary !text-[11px] !py-1 !px-2.5 transition"
        >
          {showPy ? <Eye size={12} /> : <EyeOff size={12} />} Pinyin
        </button>
      </div>
      <div className="mt-3 space-y-5">
        {quiz.map((q, qi) => {
          const qPy = showPy ? hanToPinyin(q.q) : "";
          return (
            <div key={qi}>
              <div className="font-semibold han-sans">{qi + 1}. {q.q}</div>
              {qPy && <div className="text-xs text-muted mt-0.5">{qPy}</div>}
              <div className="grid gap-2 mt-2">
                {q.options.map((o, oi) => {
                  const a = answers[qi];
                  const cls =
                    a === null
                      ? "border-border hover:border-primary"
                      : oi === q.answer
                        ? "border-jade bg-jade-soft"
                        : oi === a
                          ? "border-danger bg-danger-soft"
                          : "border-border opacity-60";
                  const oHan = extractHan(o);
                  const oPy = showPy ? hanToPinyin(o) : "";
                  return (
                    <button
                      key={oi}
                      onClick={() => pick(qi, oi)}
                      className={`text-left rounded-xl border-2 px-3 py-2 han-sans transition flex items-center justify-between gap-2 ${cls}`}
                    >
                      <span className="min-w-0">
                        <span className="block">{o}</span>
                        {oPy && <span className="block text-xs text-muted font-normal mt-0.5">{oPy}</span>}
                      </span>
                      {oHan && (
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label={`Nghe ${oHan}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            speak(oHan);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.stopPropagation();
                              speak(oHan);
                            }
                          }}
                          className="p-1 rounded-md text-muted hover:text-primary shrink-0"
                        >
                          <Volume2 size={14} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {answers[qi] !== null && <div className="text-sm text-muted mt-2">💡 {q.explain}</div>}
            </div>
          );
        })}
      </div>
      {done && (
        <div className="mt-5 rounded-2xl bg-bg p-4 flex items-center justify-between gap-3 animate-pop">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className={correct === quiz.length ? "text-jade" : "text-gold"} /> Đúng {correct}/{quiz.length} câu
          </div>
          <button onClick={() => setAnswers(quiz.map(() => null))} className="btn btn-ghost !py-1.5 text-sm"><RotateCcw size={14} /> Làm lại</button>
        </div>
      )}
    </section>
  );
}
