"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { X, PartyPopper, Zap } from "lucide-react";
import { LevelResource } from "@/components/roadmap/LevelResource";
import { levelLabel } from "@/lib/levels";
import type { Lesson } from "@/lib/types";
import { useProgress, withProgressLock, type StudyDraft } from "@/store/progress";
import { Flashcard } from "@/components/flashcard/Flashcard";
import { useHz } from "@/components/common/Tone";
import { FrontToggle } from "./FrontToggle";

function restore(lesson: Lesson, draft?: StudyDraft) {
  const words = new Map(lesson.words.map((word) => [word.id, word]));
  if (!draft || !Array.isArray(draft.words) || draft.words.length !== words.size ||
      !draft.words.every((id, i) => lesson.words[i]?.id === id) ||
      !Array.isArray(draft.remaining) || !draft.remaining.length ||
      new Set(draft.remaining).size !== draft.remaining.length ||
      !draft.remaining.every((id) => words.has(id)) ||
      !draft.again || !Object.entries(draft.again).every(([id, n]) => words.has(id) && Number.isInteger(n) && n > 0)) {
    return { queue: lesson.words, again: {} as Record<string, number> };
  }
  return { queue: draft.remaining.map((id) => words.get(id)!), again: draft.again };
}

export function StudySession({ level }: { level: number }) {
  const params = useSearchParams();
  const rawBai = Number(params.get("bai"));
  const bai = Number.isFinite(rawBai) && rawBai >= 1 ? Math.floor(rawBai) : 1;
  return <LevelResource key={level} level={level} lesson={bai}>
    {(data, index) => <StudyCards key={index} level={level} lesson={data.lessons[index - 1]} />}
  </LevelResource>;
}

function StudyCards({ level, lesson }: { level: number; lesson: Lesson }) {
  const draft = useProgress((s) => s.studyDrafts?.[lesson.id]);
  const saveDraft = useProgress((s) => s.saveStudyDraft);
  const { queue, again } = useMemo(() => restore(lesson, draft), [lesson, draft]);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const setLastLesson = useProgress((s) => s.setLastLesson);
  const hz = useHz();

  useEffect(() => {
    setLastLesson(level, lesson.index);
  }, [level, lesson.index, setLastLesson]);

  const total = lesson.words.length;
  const known = done ? total : total - queue.length;
  const current = queue[0];

  const rate = (remember: boolean) => withProgressLock((state) => {
    if (!current || done) return;
    // Reject clicks on a card that another tab has already graded or cleared.
    if (JSON.stringify(state.studyDrafts?.[lesson.id]) !== JSON.stringify(draft)) return;
    setStep((s) => s + 1);
    const remaining = queue.slice(1).map((word) => word.id);
    const words = lesson.words.map((word) => word.id);
    if (!remember) remaining.splice(Math.min(3, remaining.length), 0, current.id);
    if (!remaining.length) {
      setFinalAgain(again);
      state.markLearned(lesson.id, words, 10 + total);
      setDone(true);
      return;
    }
    saveDraft(lesson.id, {
      words, remaining,
      again: remember ? again : { ...again, [current.id]: (again[current.id] ?? 0) + 1 },
    });
  });

  const [finalAgain, setFinalAgain] = useState<Record<string, number>>({});
  const hardest = useMemo(() => Object.entries(finalAgain).sort((a, b) => b[1] - a[1]).slice(0, 5), [finalAgain]);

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
        <div data-testid="study-progress" className="text-xs font-bold text-muted tabular-nums">{known}/{total}</div>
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
            <button onClick={() => { saveDraft(lesson.id); setFinalAgain({}); setDone(false); }} className="btn btn-ghost">Học lại</button>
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
