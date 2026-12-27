"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { loadLevel } from "@/lib/data";
import { isUnlocked, levelLabel } from "@/lib/levels";
import type { LevelData } from "@/lib/types";
import { useProgress } from "@/store/progress";

interface Props {
  level: number;
  lesson?: number;
  children: (data: LevelData, index: number) => ReactNode;
}

// Load before creating questions, starting a draft or writing the resume position.
export function LevelResource({ level, lesson, children }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<LevelData>();
  const [failed, setFailed] = useState(false);
  const index = Math.min(lesson ?? 1, data?.lessons.length ?? 1);
  const unlocked = useProgress(s => !lesson || !data || isUnlocked(s.lessons, data, index, !!s.skipped[level] || level < (s.placement?.level ?? 1)));

  useEffect(() => {
    let active = true;
    loadLevel(level).then(
      value => { if (active) setData(value); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [level, attempt]);

  const path = `/lo-trinh/hsk/${level}`;
  if (failed) return (
    <div className="mx-auto max-w-xl px-4 py-8 text-center space-y-4">
      <h1 className="text-xl font-bold">Chưa tải được học liệu {levelLabel(level)}</h1>
      <p role="alert">Hãy kiểm tra kết nối mạng rồi thử lại.</p>
      <button className="btn btn-primary" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Thử lại</button>
      <Link className="btn btn-ghost" href={path}>Về lộ trình</Link>
    </div>
  );
  if (!data || data.level !== level) return (
    <div role="status" className="mx-auto max-w-3xl px-4 pt-8">
      <span className="sr-only">Đang tải học liệu…</span>
      <div className="h-96 rounded-[28px] bg-bg-soft animate-pulse" />
    </div>
  );
  if (!unlocked) return (
    <div className="mx-auto max-w-xl px-4 py-8 text-center space-y-4">
      <h1 className="text-xl font-bold">Bài {index} đang khóa</h1>
      <p>Hãy đạt ít nhất 80% bài tập Bài {index - 1} hoặc thi vượt cấp {levelLabel(level)} để mở bài này.</p>
      <Link className="btn btn-primary" href={path}>Về lộ trình</Link>
      <Link className="btn btn-ghost" href={`${path}/vuot-cap/`}>Thi vượt cấp</Link>
    </div>
  );
  return children(data, index);
}
