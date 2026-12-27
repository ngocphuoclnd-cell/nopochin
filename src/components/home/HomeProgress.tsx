"use client";
import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { useProgress, computeStreak } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { todayKey } from "@/lib/date";
import { isDue } from "@/lib/srs";
import { getNextStarterDay } from "@/lib/starterCourse";
import { resolveNextHskTarget } from "@/lib/nextLesson";
import { BambooArt, BAMBOO_STAGES, GoalRing, StreakWeek, stageOf } from "@/components/gamification/Gamification";

export function ContinueButton() {
  const mounted = useMounted();
  const startLevel = useProgress((s) => s.placement?.level);
  const skipped = useProgress((s) => s.skipped);
  const last = useProgress((s) => s.lastLesson);
  const lessons = useProgress((s) => s.lessons);
  const beginnerMode = useProgress((s) => s.settings.beginnerMode);

  if (mounted && beginnerMode) {
    const nextStarter = getNextStarterDay(lessons);
    if (nextStarter) {
      return (
        <Link href={`/lo-trinh/nhap-mon/${nextStarter.day}/`} className="btn btn-gold">
          Học tiếp Nhập môn · Ngày {nextStarter.day}/7 <ArrowRight size={16} />
        </Link>
      );
    }
  }

  if (mounted) {
    const target = resolveNextHskTarget(lessons, last, skipped, startLevel ?? (beginnerMode ? 1 : undefined));
    if (target.step === "complete") {
      return <Link href="/on-tap/?kho=1" className="btn btn-gold">Đã hoàn tất lộ trình · Ôn thẻ khó <ArrowRight size={16} /></Link>;
    }
    if (target.hasStarted || beginnerMode) {
      const lvStr = target.level === 7 ? "7–9" : String(target.level);
      return (
        <Link href={target.href} className="btn btn-gold">
          {target.step === "quiz" ? `Làm bài tập HSK ${lvStr} · Bài ${target.lesson}` : `Học tiếp HSK ${lvStr} · Bài ${target.lesson}`}{" "}
          <ArrowRight size={16} />
        </Link>
      );
    }
  }
  return (
    <Link href="/lo-trinh/hsk/1" className="btn btn-gold">
      Bắt đầu từ HSK 1 <ArrowRight size={16} />
    </Link>
  );
}

export function HomeProgress() {
  const mounted = useMounted();
  const xp = useProgress((s) => s.xp);
  const xpByDay = useProgress((s) => s.xpByDay);
  const cards = useProgress((s) => s.cards);
  const goal = useProgress((s) => s.settings.dailyGoal);
  if (!mounted) {
    return (
      <section className="card p-5 md:p-7 grid lg:grid-cols-[1.4fr_1fr] gap-6 animate-pulse" aria-hidden>
        <div className="space-y-5">
          <div className="rounded-2xl bg-bg-soft/60 h-[222px]" />
          <div className="rounded-2xl bg-bg-soft/60 h-[126px]" />
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl bg-bg-soft/60 flex-1 min-h-[210px]" />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-bg-soft/60 h-[112px]" />
            <div className="rounded-2xl bg-bg-soft/60 h-[112px]" />
          </div>
        </div>
      </section>
    );
  }

  const { index, stage, next, pct } = stageOf(xp);
  const streak = computeStreak(xpByDay);
  const today = xpByDay[todayKey()] ?? 0;
  const now = new Date();
  const due = Object.values(cards).filter((c) => isDue(c, now)).length;
  const total = Object.keys(cards).length;

  return (
    <section className="card p-5 md:p-7 grid lg:grid-cols-[1.4fr_1fr] gap-6">
      <div className="space-y-5">
        <div className="rounded-2xl bg-jade-soft/60 border border-jade/20 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold tracking-[0.18em] text-jade uppercase">Cây trúc của bạn</div>
              <div className="text-2xl font-extrabold mt-1">
                <span className="han text-primary mr-2">{stage.han}</span>{stage.name}
              </div>
              <div className="text-sm text-muted">{next ? `Còn ${next.xp - xp} XP để tới “${next.name}”` : "Bạn đã đạt cấp cao nhất!"}</div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-extrabold text-primary">{xp}</div>
              <div className="text-xs text-muted">XP</div>
            </div>
          </div>
          <div className="h-2 rounded-full bg-white/70 dark:bg-surface/90 dark:border dark:border-border/80 mt-4 overflow-hidden">
            <div className="h-full bg-jade rounded-full transition-all" style={{ width: `${pct * 100}%` }} />
          </div>
          <div className="grid grid-cols-6 gap-1 mt-3">
            {BAMBOO_STAGES.map((s, i) => (
              <div key={s.name} className={`text-center text-[10px] font-semibold ${i <= index ? "text-jade" : "text-muted"}`}>
                <div className={`mx-auto mb-1 w-6 h-6 rounded-full grid place-items-center han text-xs ${i <= index ? "bg-jade text-white" : "bg-white/70 dark:bg-surface/90 dark:border dark:border-border/80 text-muted"}`}>{s.han}</div>
                {s.name}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-gold-soft/60 border border-gold/30 p-5">
          <StreakWeek xpByDay={xpByDay} streak={streak} />
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="relative rounded-2xl bg-bg border border-border flex-1 min-h-[180px] overflow-hidden">
          <div className="absolute inset-0 p-4"><BambooArt stage={index} /></div>
          {index === 0 && (
            <div className="absolute top-4 inset-x-0 text-center text-sm text-muted px-4">
              {xp === 0
                ? "Học bài đầu tiên để gieo hạt — mỗi XP giúp cây trúc lớn thêm 🌱"
                : `Hạt mầm đã nảy (${xp} XP)! Học đều mỗi ngày để cây trúc vươn chồi 🌱`}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border p-3 flex items-center gap-3">
            <GoalRing value={today} goal={goal} />
            <div className="text-xs text-muted">Mục tiêu<br />hôm nay</div>
          </div>
          <Link href="/on-tap" className="rounded-2xl border border-border p-4 hover:bg-bg-soft transition flex flex-col justify-between">
            <Layers className="text-primary" size={20} />
            <div>
              <div className="text-2xl font-extrabold">{due}</div>
              <div className="text-xs text-muted">thẻ cần ôn · {total} thẻ</div>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
