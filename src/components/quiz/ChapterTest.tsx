"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { X, ShieldCheck } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { levelLabel, CHAPTER_SIZE, chapterKey } from "@/lib/levels";
import { buildChapterTest, type Question } from "@/lib/quiz";
import type { Lesson } from "@/lib/types";
import { useProgress } from "@/store/progress";
import { Rating } from "@/lib/srs";
import { QuizRunner, type QuizResult } from "./QuizRunner";
import { QuizResultCard } from "./QuizResultCard";

const PASS = 0.8;

export function ChapterTest({ level }: { level: number }) {
  const params = useSearchParams();
  const chapter = Math.max(1, Number(params.get("chang") || 1));
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<(QuizResult & { passed: boolean }) | null>(null);
  const [round, setRound] = useState(0);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const addToReview = useProgress((s) => s.addToReview);
  const reviewCard = useProgress((s) => s.reviewCard);

  useEffect(() => {
    loadLevel(level).then((d) => {
      const ls = d.lessons.slice((chapter - 1) * CHAPTER_SIZE, chapter * CHAPTER_SIZE);
      setLessons(ls);
      setQuestions(buildChapterTest(ls.flatMap((l) => l.words), 20));
      setResult(null);
    });
  }, [level, chapter, round]);

  const onComplete = (r: QuizResult) => {
    const score = r.correct / r.total;
    const passed = score >= PASS;
    const prev = useProgress.getState().lessons[chapterKey(level, chapter)]?.passed;
    recordQuiz(chapterKey(level, chapter), score);
    if (passed && !prev) addXp(30);
    for (const w of r.wrong) { addToReview(`w:${w.id}`); reviewCard(`w:${w.id}`, Rating.Again); }
    setResult({ ...r, passed });
  };

  const first = lessons[0]?.index, last = lessons[lessons.length - 1]?.index;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/lo-trinh/hsk/${level}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><X size={14} /> Thoát</Link>
        <div className="text-sm font-semibold text-muted">{levelLabel(level)} · Kiểm tra chặng {chapter}</div>
      </div>
      {!started ? (
        <div className="card p-8 text-center">
          <ShieldCheck className="mx-auto text-jade" size={48} />
          <h1 className="text-3xl font-extrabold mt-3">Kiểm tra định kỳ · Chặng {chapter}</h1>
          <p className="text-muted mt-2 max-w-md mx-auto">
            20 câu tổng hợp từ {first ? `Bài ${first}–${last}` : "…"}: nghĩa, chữ Hán, nghe, gõ pinyin, thanh điệu và <b>sắp xếp câu</b>. Đạt từ {PASS * 100}% nhận huy hiệu chặng và +30 XP. Từ sai sẽ được đưa vào ôn tập.
          </p>
          <button disabled={!questions.length} onClick={() => setStarted(true)} className="btn btn-primary mt-6">Bắt đầu</button>
        </div>
      ) : result ? (
        <QuizResultCard
          title={result.passed ? `Hoàn thành chặng ${chapter}! 🏅` : `Chưa đạt chặng ${chapter}`}
          score={result.correct / result.total}
          correct={result.correct}
          total={result.total}
          passed={result.passed}
          passMark={PASS}
          wrong={result.wrong}
          xp={result.correct * 2 + (result.passed ? 30 : 0)}
          nextHref={`/lo-trinh/hsk/${level}`}
          nextLabel="Về lộ trình"
          backHref={`/lo-trinh/hsk/${level}`}
          onRetry={() => { setRound((r) => r + 1); }}
        />
      ) : (
        <QuizRunner key={round} questions={questions} onComplete={onComplete} />
      )}
    </div>
  );
}
