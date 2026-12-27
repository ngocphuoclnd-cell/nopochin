import { LEVELS, lessonId } from "@/lib/levels";
import type { LessonProgress } from "@/store/progress";

export interface NextHskTarget {
  level: number;
  lesson: number;
  step: "study" | "quiz";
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

  for (let lv = start.level; lv <= 7; lv++) {
    if (omit(lv)) continue;
    const meta = LEVELS.find((x) => x.level === lv);
    const count = meta?.lessonCount ?? 29;
    const fromLesson = lv === start.level ? start.lesson : 1;
    for (let idx = fromLesson; idx <= count; idx++) {
      const prog = lessons[lessonId(lv, idx)];
      if (!prog?.passed) {
        const step = prog?.learned ? "quiz" : "study";
        return {
          level: lv,
          lesson: idx,
          step,
          href: `/lo-trinh/hsk/${lv}/${step === "quiz" ? "bai-tap" : "hoc"}/?bai=${idx}`,
          hasStarted,
        };
      }
    }
  }

  for (let lv = 1; lv < start.level; lv++) {
    if (omit(lv)) continue;
    const meta = LEVELS.find((x) => x.level === lv);
    const count = meta?.lessonCount ?? 29;
    for (let idx = 1; idx <= count; idx++) {
      const prog = lessons[lessonId(lv, idx)];
      if (!prog?.passed) {
        const step = prog?.learned ? "quiz" : "study";
        return {
          level: lv,
          lesson: idx,
          step,
          href: `/lo-trinh/hsk/${lv}/${step === "quiz" ? "bai-tap" : "hoc"}/?bai=${idx}`,
          hasStarted,
        };
      }
    }
  }

  const lastMeta = LEVELS.find((x) => x.level === 7);
  const finalLesson = lastMeta?.lessonCount ?? 488;
  return {
    level: 7,
    lesson: finalLesson,
    step: "study",
    href: `/lo-trinh/hsk/7/hoc/?bai=${finalLesson}`,
    hasStarted: true,
  };
}
