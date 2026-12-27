"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { X, ShieldCheck } from "lucide-react";
import { LevelResource } from "@/components/roadmap/LevelResource";
import { levelLabel, CHAPTER_SIZE, chapterKey } from "@/lib/levels";
import { buildChapterTest } from "@/lib/quiz";
import type { LevelData } from "@/lib/types";
import { useProgress } from "@/store/progress";
import { Rating } from "@/lib/srs";
import { QuizRunner, type QuizResult } from "./QuizRunner";
import { QuizResultCard } from "./QuizResultCard";

const PASS = 0.8;

export function ChapterTest({ level }: { level: number }) {
  const params = useSearchParams();
  const rawChang = Number(params.get("chang"));
  const chapter = Number.isFinite(rawChang) && rawChang >= 1 ? Math.floor(rawChang) : 1;
  return <LevelResource key={level} level={level}>
    {data => <ChapterRound key={chapter} data={data} chapter={chapter} />}
  </LevelResource>;
}

function ChapterRound({ data, chapter }: { data: LevelData; chapter: number }) {
  const level = data.level;
  const clampedChapter = Math.min(chapter, Math.ceil(data.lessons.length / CHAPTER_SIZE));
  const lessons = data.lessons.slice((clampedChapter - 1) * CHAPTER_SIZE, clampedChapter * CHAPTER_SIZE);
  const makeQuestions = () => buildChapterTest(lessons.flatMap(l => l.words), 20);
  const [questions, setQuestions] = useState(makeQuestions);
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<(QuizResult & { passed: boolean; xp: number }) | null>(null);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const addToReview = useProgress((s) => s.addToReview);
  const reviewCard = useProgress((s) => s.reviewCard);

  const onComplete = (r: QuizResult) => {
    const score = r.correct / r.total;
    const passed = score >= PASS;
    const key = chapterKey(level, clampedChapter);
    const prev = useProgress.getState().lessons[key]?.passed;
    recordQuiz(key, score);
    const bonus = passed && !prev ? 30 : 0;
    if (bonus) addXp(bonus);
    for (const w of r.wrong) { addToReview(`w:${w.id}`); reviewCard(`w:${w.id}`, Rating.Again); }
    setResult({ ...r, passed, xp: r.correct * 2 + bonus });
  };

  const first = lessons[0]?.index, last = lessons[lessons.length - 1]?.index;
  const estFirst = (clampedChapter - 1) * CHAPTER_SIZE + 1;
  const estLast = clampedChapter * CHAPTER_SIZE;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/lo-trinh/hsk/${level}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><X size={14} /> Thoát</Link>
        <div className="text-sm font-semibold text-muted">{levelLabel(level)} · Kiểm tra chặng {clampedChapter}</div>
      </div>
      {!started ? (
        <div className="card p-8 text-center">
          <ShieldCheck className="mx-auto text-jade" size={48} />
          <h1 className="text-3xl font-extrabold mt-3">Kiểm tra định kỳ · Chặng {clampedChapter}</h1>
          <p className="text-muted mt-2 max-w-md mx-auto">
            20 câu tổng hợp từ Bài {first ?? estFirst}–{last ?? estLast}: nghĩa, chữ Hán, nghe, gõ pinyin, thanh điệu và <b>sắp xếp câu</b>. Đạt từ {PASS * 100}% nhận huy hiệu chặng và +30 XP. Từ sai sẽ được đưa vào ôn tập.
          </p>
          <button disabled={!questions.length} onClick={() => setStarted(true)} className="btn btn-primary mt-6">Bắt đầu</button>
        </div>
      ) : result ? (
        <QuizResultCard
          title={result.passed ? `Hoàn thành chặng ${clampedChapter}! 🏅` : `Chưa đạt chặng ${clampedChapter}`}
          score={result.correct / result.total}
          correct={result.correct}
          total={result.total}
          passed={result.passed}
          passMark={PASS}
          wrong={result.wrong}
          xp={result.xp}
          nextHref={`/lo-trinh/hsk/${level}`}
          nextLabel="Về lộ trình"
          backHref={`/lo-trinh/hsk/${level}`}
          onRetry={() => { setQuestions(makeQuestions()); setResult(null); }}
        />
      ) : (
        <QuizRunner questions={questions} onComplete={onComplete} />
      )}
    </div>
  );
}
