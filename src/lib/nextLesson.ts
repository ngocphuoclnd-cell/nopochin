import { LEVELS, lessonId } from "@/lib/levels";
import type { LessonProgress } from "@/store/progress";

export interface NextHskTarget {
  level: number;
  lesson: number;
  step: "study" | "quiz" | "complete";
  href: string;
  hasStarted: boolean;
}

export function clampLessonPosition(level?: number, lesson?: number): { level: number; lesson: number } {
  const lv = Number.isFinite(level) && (level ?? 0) >= 1 ? Math.min(7, Math.floor(level!)) : 1;
  const meta = LEVELS.find((x) => x.level === lv) ?? LEVELS[0];
  const maxLesson = meta?.lessonCount ?? 29;
  const ls = Number.isFinite(lesson) && (lesson ?? 0) >= 1 ? Math.min(maxLesson, Math.floor(lesson!)) : 1;
  return { level: lv, lesson: ls };
}

/**
 * Định vị chính xác bài học HSK tiếp theo:
 * - Chặn tuyệt đối Bài 0 hoặc tràn quá số bài tối đa của cấp (vd HSK 1 Bài 30).
 * - Nếu bài hiện tại đã học thẻ (learned) nhưng chưa qua bài tập (!passed) -> dẫn thẳng sang làm bài tập.
 * - Nếu bài hiện tại đã passed (hoặc người học vừa thi vượt cấp) -> tự nhảy sang bài kế tiếp hoặc cấp kế tiếp.
 */
export function resolveNextHskTarget(
  lessons: Record<string, LessonProgress>,
  lastLesson?: { level: number; lesson: number },
  skipped: Record<string, boolean> = {},
  startLevel?: number,
): NextHskTarget {
  const anyHskProgress = Object.keys(lessons).some((k) => /^h[1-7]-l\d{3}$/.test(k));
  const hasStarted = !!lastLesson || anyHskProgress || Object.values(skipped).some(Boolean);
  // The course choice controls recommendations. Legacy exemptions still grant access.
  const start = clampLessonPosition(lastLesson?.level ?? startLevel, lastLesson?.lesson);
  const omit = (lv: number) => startLevel ? lv < startLevel : skipped[lv];

  // Keep the active lesson first. Scan the entire level before graduating,
  // including holes preceding the cursor in imported progress.
  const ordered = [...LEVELS.filter(x => x.level >= start.level), ...LEVELS.filter(x => x.level < start.level)];
  for (const { level, lessonCount } of ordered) {
    if (omit(level)) continue;
    const current = level === start.level && !lessons[lessonId(level, start.lesson)]?.passed ? start.lesson : 1;
    for (let lesson = current; lesson <= lessonCount; lesson++) {
      const progress = lessons[lessonId(level, lesson)];
      if (progress?.passed) continue;
      const step = progress?.learned ? "quiz" : "study";
      return {
        level, lesson, step, hasStarted,
        href: `/lo-trinh/hsk/${level}/${step === "quiz" ? "bai-tap" : "hoc"}/?bai=${lesson}`,
      };
    }
  }
  return { level: 7, lesson: LEVELS[LEVELS.length - 1].lessonCount, step: "complete", href: "/thi-thu/", hasStarted: true };
}
