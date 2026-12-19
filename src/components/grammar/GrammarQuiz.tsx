"use client";
import { useState } from "react";
import { CheckCircle2, ClipboardCheck, RotateCcw } from "lucide-react";
import { useProgress } from "@/store/progress";

interface Q { q: string; options: string[]; answer: number; explain: string }

export function GrammarQuiz({ slug, quiz }: { slug: string; quiz: Q[] }) {
  const [answers, setAnswers] = useState<(number | null)[]>(quiz.map(() => null));
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const [rewarded, setRewarded] = useState(false);
  const done = answers.every((a) => a !== null);
  const correct = answers.filter((a, i) => a === quiz[i].answer).length;

  const pick = (qi: number, oi: number) => {
    if (answers[qi] !== null) return;
    const next = answers.map((a, i) => (i === qi ? oi : a));
    setAnswers(next);
    if (next.every((a) => a !== null) && !rewarded) {
      const score = next.filter((a, i) => a === quiz[i].answer).length / quiz.length;
      recordQuiz(`g:${slug}`, score);
      addXp(5 + Math.round(score * 5));
      setRewarded(true);
    }
  };

  return (
    <section className="card p-5">
      <div className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-2"><ClipboardCheck size={15} /> Tự kiểm tra</div>
      <div className="mt-3 space-y-5">
        {quiz.map((q, qi) => (
          <div key={qi}>
            <div className="font-semibold">{qi + 1}. {q.q}</div>
            <div className="grid gap-2 mt-2">
              {q.options.map((o, oi) => {
                const a = answers[qi];
                const cls = a === null ? "border-border hover:border-primary" : oi === q.answer ? "border-jade bg-jade-soft" : oi === a ? "border-danger bg-danger-soft" : "border-border opacity-60";
                return (
                  <button key={oi} onClick={() => pick(qi, oi)} className={`text-left rounded-xl border-2 px-3 py-2 han-sans transition ${cls}`}>{o}</button>
                );
              })}
            </div>
            {answers[qi] !== null && <div className="text-sm text-muted mt-2">💡 {q.explain}</div>}
          </div>
        ))}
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
