"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { levelLabel } from "@/lib/levels";
import { buildDictation, buildLessonQuiz, type Question } from "@/lib/quiz";
import type { LevelData, Lesson } from "@/lib/types";
import { useProgress, starsFor } from "@/store/progress";
import { Rating } from "@/lib/srs";
import { QuizRunner, type QuizResult } from "./QuizRunner";
import { QuizResultCard } from "./QuizResultCard";

export function LessonQuiz({ level }: { level: number }) {
  const params = useSearchParams();
  const rawBai = Number(params.get("bai"));
  const bai = Number.isFinite(rawBai) && rawBai >= 1 ? Math.floor(rawBai) : 1;
  const dictation = params.get("mode") === "nghe";
  const [data, setData] = useState<LevelData | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<(QuizResult & { stars: number; passed: boolean; xp: number }) | null>(null);
  const [round, setRound] = useState(0);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const markLearned = useProgress((s) => s.markLearned);
  const addXp = useProgress((s) => s.addXp);
  const reviewCard = useProgress((s) => s.reviewCard);
  const addToReview = useProgress((s) => s.addToReview);
  const setLastLesson = useProgress((s) => s.setLastLesson);

  useEffect(() => {
    loadLevel(level).then((d) => {
      setData(d);
      const clampedIdx = Math.min(d.lessons.length, Math.max(1, bai));
      const l = d.lessons[clampedIdx - 1] ?? d.lessons[0];
      setLesson(l);
      // Ở các bài đầu HSK 1 (Bài 1–3), chỉ lấy từ nhiễu trong các bài đã học tới bài hiện tại để không ném từ chưa học vào mặt người mới
      const from = Math.max(0, l.index - 4);
      const to = level === 1 && l.index <= 3 ? Math.max(1, l.index) : Math.min(d.lessons.length, l.index + 3);
      const pool = d.lessons.slice(from, to).flatMap((x) => x.words);
      setQuestions(dictation ? buildDictation(l.words, pool) : buildLessonQuiz(l.words, pool, Math.max(12, Math.round(l.words.length * 1.5))));
      setResult(null);
      setLastLesson(level, l.index);
    });
  }, [level, bai, dictation, round, setLastLesson]);

  const onComplete = (r: QuizResult) => {
    if (!lesson) return;
    const score = r.correct / r.total;
    let stars = 0, passed = score >= 0.8, bonus = 0;
    if (!dictation) {
      const prevEntry = useProgress.getState().lessons[lesson.id];
      const wasLearned = !!prevEntry?.learned;
      const wasPassed = !!prevEntry?.passed;
      const prevStars = prevEntry?.stars ?? 0;
      if (score >= 0.8 && !wasLearned) {
        markLearned(lesson.id, lesson.words.map((w) => w.id));
      }
      const res = recordQuiz(lesson.id, score);
      stars = res.stars;
      passed = res.passed;
      const passBonus = score >= 0.8 && !wasPassed ? 10 : 0;
      const starDelta = Math.max(0, starsFor(score) - prevStars);
      bonus = passBonus + starDelta * 5;
      if (bonus) addXp(bonus);
      if (passed && data) {
        if (lesson.index < data.lessons.length) setLastLesson(level, lesson.index + 1);
        else if (level < 7) setLastLesson(level + 1, 1);
      }
    } else if (passed) {
      bonus = 5;
      addXp(5);
    }
    // từ sai: đưa vào ôn tập và đánh dấu "Again" để gặp lại sớm
    for (const w of r.wrong) { addToReview(`w:${w.id}`); reviewCard(`w:${w.id}`, Rating.Again); }
    setResult({ ...r, stars: dictation ? 0 : stars || starsFor(score), passed, xp: r.correct * 2 + bonus });
  };

  if (!lesson || !data) return <div className="mx-auto max-w-3xl px-4 pt-8"><div className="h-96 rounded-[28px] bg-bg-soft animate-pulse" /></div>;
  const hasNext = lesson.index < data.lessons.length;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/lo-trinh/hsk/${level}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><X size={14} /> Thoát</Link>
        <div className="text-sm font-semibold text-muted">{levelLabel(level)} · Bài {lesson.index} · {dictation ? "Nghe viết" : "Bài tập"}</div>
      </div>
      {result ? (
        <QuizResultCard
          title={dictation ? `Nghe viết Bài ${lesson.index}` : `Kết quả Bài ${lesson.index}`}
          score={result.correct / result.total}
          correct={result.correct}
          total={result.total}
          stars={dictation ? undefined : result.stars}
          passed={result.passed}
          passMark={0.8}
          wrong={result.wrong}
          xp={result.xp}
          nextHref={hasNext ? `/lo-trinh/hsk/${level}/hoc/?bai=${lesson.index + 1}` : `/lo-trinh/hsk/${level}`}
          nextLabel={hasNext ? `Học Bài ${lesson.index + 1}` : "Hoàn thành cấp độ"}
          backHref={`/lo-trinh/hsk/${level}`}
          onRetry={() => setRound((r) => r + 1)}
        />
      ) : (
        questions.length > 0 && <QuizRunner key={round} questions={questions} onComplete={onComplete} />
      )}
    </div>
  );
}
