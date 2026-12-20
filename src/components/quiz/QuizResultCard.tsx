"use client";
import Link from "next/link";
import { Star, RotateCcw, ArrowRight, Trophy } from "lucide-react";
import type { Word } from "@/lib/types";
import { ToneHanzi, useHz } from "@/components/common/Tone";
import { meaningOf } from "@/lib/quiz";

interface Props {
  score: number;
  correct: number;
  total: number;
  stars?: number;
  passed: boolean;
  passMark: number;
  wrong: Word[];
  xp: number;
  title: string;
  nextHref?: string;
  nextLabel?: string;
  backHref: string;
  onRetry: () => void;
}

export function QuizResultCard(p: Props) {
  const hz = useHz();
  return (
    <div className="card p-6 md:p-10 text-center animate-pop">
      <Trophy className={`mx-auto ${p.passed ? "text-gold" : "text-muted"}`} size={48} />
      <h2 className="text-2xl md:text-3xl font-extrabold mt-3">{p.title}</h2>
      <div className="text-6xl font-extrabold mt-4 tabular-nums" style={{ color: p.passed ? "var(--jade)" : "var(--danger)" }}>
        {Math.round(p.score * 100)}%
      </div>
      <div className="text-muted">{p.correct}/{p.total} câu đúng · +{p.xp} XP</div>
      {p.stars !== undefined && (
        <div className="flex justify-center gap-1 mt-3">
          {[1, 2, 3].map((i) => <Star key={i} size={30} className={i <= p.stars! ? "text-gold fill-gold" : "text-border"} />)}
        </div>
      )}
      <p className="mt-3 text-sm">
        {p.passed ? "Xuất sắc! Bạn đã vượt qua." : `Cần đạt ${Math.round(p.passMark * 100)}% để qua. Ôn lại các từ sai rồi thử lại nhé!`}
      </p>
      {p.wrong.length > 0 && (
        <div className="mt-5 text-left max-w-md mx-auto">
          <div className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Từ cần ôn lại ({p.wrong.length})</div>
          <div className="grid gap-2">
            {p.wrong.slice(0, 10).map((w) => (
              <div key={w.id} className="flex items-center gap-3 rounded-xl bg-bg border border-border px-3 py-2">
                <ToneHanzi hz={hz(w)} py={w.py} className="han text-2xl font-bold" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{w.py}{w.hv && <span className="text-xs text-muted uppercase"> · {w.hv}</span>}</div>
                  <div className="text-xs text-muted truncate">{meaningOf(w)}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-xs text-muted mt-2">Các từ này đã có trong lịch Ôn tập và sẽ xuất hiện sớm hơn.</div>
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-3 mt-7">
        {p.passed && p.nextHref && <Link href={p.nextHref} className="btn btn-primary">{p.nextLabel ?? "Tiếp theo"} <ArrowRight size={16} /></Link>}
        <button onClick={p.onRetry} className="btn btn-ghost"><RotateCcw size={16} /> Làm lại</button>
        <Link href={p.backHref} className="btn btn-ghost">Về lộ trình</Link>
      </div>
    </div>
  );
}
