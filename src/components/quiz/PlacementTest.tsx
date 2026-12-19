"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Trophy } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { levelLabel } from "@/lib/levels";
import { buildPlacement, type Question } from "@/lib/quiz";
import type { LevelData } from "@/lib/types";
import { useProgress } from "@/store/progress";
import { Rating } from "@/lib/srs";
import { QuizRunner, type QuizResult } from "./QuizRunner";
import { QuizResultCard } from "./QuizResultCard";

const PASS = 0.85;

export function PlacementTest({ level }: { level: number }) {
  const [data, setData] = useState<LevelData | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<(QuizResult & { passed: boolean }) | null>(null);
  const [round, setRound] = useState(0);
  const skipLevel = useProgress((s) => s.skipLevel);
  const addXp = useProgress((s) => s.addXp);
  const addToReview = useProgress((s) => s.addToReview);
  const reviewCard = useProgress((s) => s.reviewCard);

  useEffect(() => {
    loadLevel(level).then((d) => {
      setData(d);
      setQuestions(buildPlacement(d.lessons.flatMap((l) => l.words), 30));
      setResult(null);
    });
  }, [level, round]);

  const onComplete = (r: QuizResult) => {
    const passed = r.correct / r.total >= PASS;
    if (passed && data) {
      skipLevel(level, data.lessons.map((l) => l.id));
      addXp(50);
    }
    for (const w of r.wrong) {
      addToReview(`w:${w.id}`);
      reviewCard(`w:${w.id}`, Rating.Again);
    }
    setResult({ ...r, passed });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/lo-trinh/hsk/${level}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><X size={14} /> Thoát</Link>
        <div className="text-sm font-semibold text-muted">Thi vượt cấp {levelLabel(level)}</div>
      </div>
      {!started ? (
        <div className="card p-8 text-center">
          <Trophy className="mx-auto text-gold" size={48} />
          <h1 className="text-3xl font-extrabold mt-3">Thi vượt cấp {levelLabel(level)}</h1>
          <p className="text-muted mt-2 max-w-md mx-auto">30 câu ngẫu nhiên từ {data ? data.wordCount : "…"} từ của cấp này: chọn nghĩa, chọn chữ, nghe chọn từ và thanh điệu. Đạt từ {PASS * 100}% sẽ mở khóa tất cả các bài.</p>
          <button disabled={!questions.length} onClick={() => setStarted(true)} className="btn btn-primary mt-6">Bắt đầu thi</button>
        </div>
      ) : result ? (
        <QuizResultCard
          title={result.passed ? `Bạn đã vượt cấp ${levelLabel(level)}!` : "Chưa vượt cấp"}
          score={result.correct / result.total}
          correct={result.correct}
          total={result.total}
          passed={result.passed}
          passMark={PASS}
          wrong={result.wrong}
          xp={result.correct * 2 + (result.passed ? 50 : 0)}
          nextHref={level < 7 ? `/lo-trinh/hsk/${level + 1}` : "/lo-trinh"}
          nextLabel={level < 7 ? `Sang ${levelLabel(level + 1)}` : "Về lộ trình"}
          backHref={`/lo-trinh/hsk/${level}`}
          onRetry={() => { setRound((r) => r + 1); }}
        />
      ) : (
        <QuizRunner key={round} questions={questions} onComplete={onComplete} />
      )}
    </div>
  );
}
