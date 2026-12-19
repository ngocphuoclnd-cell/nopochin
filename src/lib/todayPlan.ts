import type { DayActivity, LessonProgress } from "@/store/progress";
import { getNextStarterDay } from "@/lib/starterCourse";

export interface PlanTask {
  id: "review" | "learn" | "talk" | "pron";
  title: string;
  detail: string;
  href: string;
  done: boolean;
  progress?: [number, number];
}

export interface PlanInput {
  dueNow: number;
  totalCards: number;
  today?: Partial<DayActivity>;
  nextLesson: { level: number; lesson: number };
  nextStep?: "study" | "quiz";
  goal?: "giao-tiep" | "hsk" | "ca-hai";
  beginnerMode?: boolean;
  lessons?: Record<string, LessonProgress>;
}

/** Kế hoạch học trong ngày: ôn → học mới → giao tiếp/đọc → phát âm */
export function computeTodayPlan(p: PlanInput): PlanTask[] {
  const t = p.today ?? {};
  const pronCount = (t.speak ?? 0) + (t.pron ?? 0);
  const safeLevel = Math.max(1, Math.min(7, Math.floor(p.nextLesson.level) || 1));
  const safeLesson = Math.max(1, Math.floor(p.nextLesson.lesson) || 1);
  const lvLabel = safeLevel === 7 ? "7–9" : String(safeLevel);
  const starterNext = p.beginnerMode && p.lessons ? getNextStarterDay(p.lessons) : null;
  const learnedToday = (t.learn ?? 0) >= 1;
  const isQuizStep = p.nextStep === "quiz";
  const tasks: PlanTask[] = [
    {
      id: "review",
      title: p.totalCards === 0 ? "Ôn tập (chưa có thẻ)" : p.dueNow > 0 ? `Ôn ${p.dueNow} thẻ đến hạn` : "Ôn tập",
      detail: p.totalCards === 0 ? "Thẻ sẽ xuất hiện sau khi bạn học bài đầu tiên" : p.dueNow > 0 ? "Ôn đúng lúc sắp quên giúp nhớ lâu nhất" : "Đã ôn hết thẻ đến hạn hôm nay",
      href: "/on-tap",
      done: p.totalCards > 0 && p.dueNow === 0,
    },
    starterNext
      ? {
          id: "learn",
          title: `Nhập môn Ngày ${starterNext.day}/7 · ${starterNext.badge.split("·")[1]?.trim() ?? ""}`,
          detail: learnedToday ? `Đã hoàn thành bài mới hôm nay · bấm để học tiếp Ngày ${starterNext.day}` : starterNext.title,
          href: `/lo-trinh/nhap-mon/${starterNext.day}/`,
          done: learnedToday,
        }
      : {
          id: "learn",
          title: isQuizStep ? `Làm bài tập HSK ${lvLabel} · Bài ${safeLesson}` : `Học HSK ${lvLabel} · Bài ${safeLesson}`,
          detail: learnedToday
            ? `Đã hoàn thành mục tiêu bài mới hôm nay · tiếp theo: Bài ${safeLesson}`
            : isQuizStep
              ? "Bạn đã học thẻ — đạt ≥ 80% bài tập để mở bài tiếp theo"
              : "10 từ mới: học thẻ rồi làm bài tập",
          href: `/lo-trinh/hsk/${safeLevel}/${isQuizStep ? "bai-tap" : "hoc"}/?bai=${safeLesson}`,
          done: learnedToday,
        },
    {
      id: "talk",
      title: p.goal === "hsk" ? "Đọc 1 bài hoặc 1 bài giao tiếp" : "1 bài giao tiếp hoặc bài đọc",
      detail: "Học câu trong ngữ cảnh, nhập vai nói theo",
      href: p.goal === "hsk" ? "/doc" : "/giao-tiep",
      done: (t.read ?? 0) >= 1,
    },
    {
      id: "pron",
      title: "Luyện phát âm 10 lượt",
      detail: "Shadowing, thanh điệu, cặp âm hoặc số đếm",
      href: "/cong-cu/shadowing",
      done: pronCount >= 10,
      progress: [Math.min(10, pronCount), 10],
    },
  ];
  return tasks;
}
