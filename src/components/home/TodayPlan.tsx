"use client";
import Link from "next/link";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { isDue } from "@/lib/srs";
import { todayKey } from "@/lib/date";
import { resolveNextHskTarget } from "@/lib/nextLesson";
import { computeTodayPlan } from "@/lib/todayPlan";

export function TodayPlan() {
  const mounted = useMounted();
  const cards = useProgress((s) => s.cards);
  const activity = useProgress((s) => s.activity);
  const lessons = useProgress((s) => s.lessons);
  const last = useProgress((s) => s.lastLesson);
  const goal = useProgress((s) => s.goal);
  const beginnerMode = useProgress((s) => s.settings.beginnerMode);
  if (!mounted) return <section className="card h-48 animate-pulse" />;

  const now = new Date();
  const dueNow = Object.values(cards).filter((c) => isDue(c, now)).length;
  const target = resolveNextHskTarget(lessons, last);
  const tasks = computeTodayPlan({
    dueNow,
    totalCards: Object.keys(cards).length,
    today: activity[todayKey()],
    nextLesson: { level: target.level, lesson: target.lesson },
    nextStep: target.step,
    goal,
    beginnerMode,
    lessons,
  });
  const done = tasks.filter((t) => t.done).length;

  return (
    <section className="card p-5 md:p-7" data-testid="today-plan">
      <div className="flex items-end justify-between gap-3 mb-4">
        <div>
          <div className="text-xs font-bold tracking-[0.18em] text-primary uppercase">Kế hoạch hôm nay</div>
          <h2 className="text-2xl font-extrabold">{done === tasks.length ? "Xuất sắc! Bạn đã hoàn thành hôm nay 🎉" : "Học gì hôm nay?"}</h2>
        </div>
        <div className="text-sm font-bold tabular-nums">{done}/{tasks.length}</div>
      </div>
      <div className="h-2 rounded-full bg-bg-soft overflow-hidden mb-4">
        <div className="h-full bg-gold rounded-full transition-all" style={{ width: `${(done / tasks.length) * 100}%` }} />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {tasks.map((t, i) => (
          <Link key={t.id} href={t.href} className={`group rounded-2xl border p-4 flex gap-3 items-start transition ${t.done ? "border-jade/40 bg-jade-soft/50" : "border-border hover:border-primary hover:bg-primary-soft/30"}`}>
            {t.done ? <CheckCircle2 className="text-jade shrink-0" /> : <Circle className="text-muted shrink-0" />}
            <div className="min-w-0 flex-1">
              <div className="font-bold"><span className="text-muted mr-1">{i + 1}.</span>{t.title}</div>
              <div className="text-xs text-muted">{t.detail}{t.progress && ` · ${t.progress[0]}/${t.progress[1]}`}</div>
            </div>
            {!t.done && <ArrowRight size={16} className="text-primary shrink-0 mt-1 group-hover:translate-x-0.5 transition" />}
          </Link>
        ))}
      </div>
    </section>
  );
}
