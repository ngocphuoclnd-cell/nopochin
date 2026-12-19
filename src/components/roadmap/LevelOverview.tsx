"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LEVELS, LEVEL_COLORS, LEVEL_TEXT_COLORS, lessonId, levelLabel } from "@/lib/levels";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

export function useLevelStats(level: number, lessonCount: number) {
  const lessons = useProgress((s) => s.lessons);
  let passed = 0, stars = 0;
  for (let i = 1; i <= lessonCount; i++) {
    const p = lessons[lessonId(level, i)];
    if (p?.passed) passed++;
    stars += p?.stars ?? 0;
  }
  return { passed, stars, pct: lessonCount ? passed / lessonCount : 0 };
}

function LevelCard({ level }: { level: (typeof LEVELS)[number] }) {
  const mounted = useMounted();
  const { passed, pct } = useLevelStats(level.level, level.lessonCount);
  const color = LEVEL_COLORS[level.level];
  const textColor = LEVEL_TEXT_COLORS[level.level];
  return (
    <Link href={`/lo-trinh/hsk/${level.level}`} className="group card p-5 hover:shadow-lg transition relative overflow-hidden">
      <div className="absolute right-0 top-0 h-full w-1.5" style={{ background: color }} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: textColor }}>{level.short}</div>
          <div className="text-2xl font-extrabold">{levelLabel(level.level)}</div>
        </div>
        <span className="w-12 h-12 rounded-2xl grid place-items-center text-white font-extrabold text-lg" style={{ background: color }}>
          {level.level === 7 ? "7+" : level.level}
        </span>
      </div>
      <p className="text-sm text-muted mt-2 min-h-[40px]">{level.desc}</p>
      <div className="flex items-center gap-4 mt-3 text-xs text-muted">
        <span><b className="text-ink">{level.wordCount.toLocaleString("vi-VN")}</b> từ</span>
        <span><b className="text-ink">{level.lessonCount}</b> bài</span>
        <span>{mounted ? `${passed}/${level.lessonCount} bài xong` : ""}</span>
      </div>
      <div className="h-1.5 rounded-full bg-bg-soft mt-3 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${(mounted ? pct : 0) * 100}%`, background: color }} />
      </div>
      <div className="mt-4 text-sm font-bold text-primary inline-flex items-center gap-1 group-hover:gap-2 transition-all">
        {mounted && passed > 0 ? "Học tiếp" : "Vào học"} <ArrowRight size={16} />
      </div>
    </Link>
  );
}

export function LevelOverview() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {LEVELS.map((l) => <LevelCard key={l.level} level={l} />)}
      <div className="card p-5 bg-bg-soft/60 border-dashed text-sm text-muted space-y-2">
        <div className="font-bold text-ink">Về HSK 3.0</div>
        <p>Từ 13/12/2026, kỳ thi HSK chuyển hẳn sang chuẩn 3.0 gồm 9 cấp (3 bậc: sơ – trung – cao). Cấp 7–9 thi chung một bài.</p>
        <p>Mỗi từ vẫn ghi chú cấp HSK 2.0 tương ứng cho bạn nào đang học giáo trình cũ.</p>
      </div>
    </div>
  );
}
