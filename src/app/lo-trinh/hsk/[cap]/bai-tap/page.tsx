import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { LEVELS } from "@/lib/levels";
import { LessonQuiz } from "@/components/quiz/LessonQuiz";

export function generateStaticParams() {
  return LEVELS.map((l) => ({ cap: String(l.level) }));
}

export const metadata: Metadata = { title: "Bài tập" };

export default async function QuizPage({ params }: { params: Promise<{ cap: string }> }) {
  const { cap } = await params;
  if (!LEVELS.some((l) => l.level === Number(cap))) notFound();
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 pt-8"><div className="h-96 rounded-[28px] bg-bg-soft animate-pulse" /></div>}>
      <LessonQuiz level={Number(cap)} />
    </Suspense>
  );
}
