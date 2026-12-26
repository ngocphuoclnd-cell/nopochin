"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { X, PartyPopper, Zap } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { levelLabel } from "@/lib/levels";
import type { Lesson, Word } from "@/lib/types";
import { useProgress } from "@/store/progress";
import { Flashcard } from "@/components/flashcard/Flashcard";
import { useHz } from "@/components/common/Tone";
import { FrontToggle } from "./FrontToggle";

export function StudySession({ level }: { level: number }) {
  const params = useSearchParams();
  const rawBai = Number(params.get("bai"));
  const bai = Number.isFinite(rawBai) && rawBai >= 1 ? Math.floor(rawBai) : 1;
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [queue, setQueue] = useState<Word[]>([]);
  const [known, setKnown] = useState(0);
  const [again, setAgain] = useState<Record<string, number>>({});
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const markLearned = useProgress((s) => s.markLearned);
  const addXp = useProgress((s) => s.addXp);
  const setLastLesson = useProgress((s) => s.setLastLesson);
  const hz = useHz();

  useEffect(() => {
    loadLevel(level).then((d) => {
      const clampedIdx = Math.min(d.lessons.length, Math.max(1, bai));
      const l = d.lessons[clampedIdx - 1] ?? d.lessons[0];
      setLesson(l);
      setQueue(l.words);
      setKnown(0);
      setAgain({});
      setDone(false);
      setLastLesson(level, l.index);
    });
  }, [level, bai, setLastLesson]);

  const total = lesson?.words.length ?? 0;
  const current = queue[0];

  const rate = (remember: boolean) => {
    if (!current) return;
    setStep((s) => s + 1);
    if (remember) {
      const rest = queue.slice(1);
      setKnown((k) => k + 1);
      setQueue(rest);
      if (!rest.length && lesson) {
        markLearned(lesson.id, lesson.words.map((w) => w.id));
        addXp(10 + lesson.words.length);
        setDone(true);
      }
    } else {
      setAgain((a) => ({ ...a, [current.id]: (a[current.id] ?? 0) + 1 }));
      // đưa thẻ về sau 3 thẻ để gặp lại sớm
      const rest = queue.slice(1);
      const pos = Math.min(3, rest.length);
      setQueue([...rest.slice(0, pos), current, ...rest.slice(pos)]);
    }
  };

  const hardest = useMemo(() => Object.entries(again).sort((a, b) => b[1] - a[1]).slice(0, 5), [again]);

  if (!lesson) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6" aria-hidden>
        <div className="flex items-center justify-between gap-3 mb-4 h-9">
          <div className="h-8 w-44 rounded-full bg-bg-soft animate-pulse" />
          <div className="h-8 w-36 rounded-full bg-bg-soft animate-pulse" />
        </div>
        <div className="h-2.5 rounded-full bg-bg-soft mb-5 animate-pulse" />
        <div className="min-h-[560px] rounded-[28px] bg-bg-soft animate-pulse" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={`/lo-trinh/hsk/${level}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><X size={14} /> Thoát</Link>
          <h1 className="text-sm font-semibold text-muted truncate">{levelLabel(level)} · Bài {lesson.index}<span className="hidden sm:inline"> · Học thẻ</span></h1>
        </div>
        <FrontToggle />
      </div>

      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-2.5 rounded-full bg-bg-soft overflow-hidden">
          <div className="h-full bg-jade rounded-full transition-all" style={{ width: `${(known / total) * 100}%` }} />
        </div>
        <div className="text-xs font-bold text-muted tabular-nums">{known}/{total}</div>
      </div>

      {done ? (
        <div className="card p-8 text-center animate-pop">
          <PartyPopper className="mx-auto text-gold" size={44} />
          <h2 className="text-2xl font-extrabold mt-3">Hoàn thành học thẻ Bài {lesson.index}!</h2>
          <p className="text-muted mt-1">+{10 + total} XP · {total} từ đã được thêm vào lịch ôn tập thông minh.</p>
          {hardest.length > 0 && (
            <div className="mt-4 text-sm">
              <div className="text-muted mb-2">Từ bạn cần chú ý:</div>
              <div className="flex flex-wrap justify-center gap-2">
                {hardest.map(([id, n]) => {
                  const w = lesson.words.find((x) => x.id === id)!;
                  return <span key={id} className="pill bg-danger-soft text-danger han-sans text-sm">{hz(w)} · {w.py} ×{n}</span>;
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3 mt-6">
            <Link href={`/lo-trinh/hsk/${level}/bai-tap/?bai=${lesson.index}`} className="btn btn-primary"><Zap size={16} /> Làm bài tập ngay</Link>
            <button onClick={() => { setQueue(lesson.words); setKnown(0); setAgain({}); setDone(false); }} className="btn btn-ghost">Học lại</button>
            <Link href={`/lo-trinh/hsk/${level}`} className="btn btn-ghost">Về lộ trình</Link>
          </div>
        </div>
      ) : current ? (
        <Flashcard
          key={`${current.id}-${step}`}
          word={current}
          rateButtons={[
            { key: "1", label: "↺ Cần ôn", className: "bg-danger-soft text-danger hover:brightness-95", onClick: () => rate(false) },
            { key: "2", label: "✓ Đã nhớ", className: "bg-jade text-white hover:brightness-110", onClick: () => rate(true) },
          ]}
        />
      ) : null}
    </div>
  );
}
