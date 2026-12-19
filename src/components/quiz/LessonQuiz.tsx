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
  const bai = Number(params.get("bai") || 1);
  const dictation = params.get("mode") === "nghe";
  const [data, setData] = useState<LevelData | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [result, setResult] = useState<(QuizResult & { stars: number; passed: boolean; xp: number }) | null>(null);
  const [round, setRound] = useState(0);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const reviewCard = useProgress((s) => s.reviewCard);
  const addToReview = useProgress((s) => s.addToReview);
  const setLastLesson = useProgress((s) => s.setLastLesson);

  useEffect(() => {
    loadLevel(level).then((d) => {
      setData(d);
      const l = d.lessons[bai - 1] ?? d.lessons[0];
      setLesson(l);
      // nhiễu lấy từ các bài lân cận
      const from = Math.max(0, l.index - 4), to = Math.min(d.lessons.length, l.index + 3);
      const pool = d.lessons.slice(from, to).flatMap((x) => x.words);
      setQuestions(dictation ? buildDictation(l.words) : buildLessonQuiz(l.words, pool, Math.max(12, Math.round(l.words.length * 1.5))));
      setResult(null);
    });
    setLastLesson(level, bai);
  }, [level, bai, dictation, round, setLastLesson]);

  const onComplete = (r: QuizResult) => {
    if (!lesson) return;
    const score = r.correct / r.total;
    let stars = 0, passed = score >= 0.8, bonus = 0;
    if (!dictation) {
      const res = recordQuiz(lesson.id, score);
      stars = res.stars;
      passed = res.passed;
      bonus = passed ? 10 + stars * 5 : 0;
      if (bonus) addXp(bonus);
    } else if (passed) { bonus = 5; addXp(5); }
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
