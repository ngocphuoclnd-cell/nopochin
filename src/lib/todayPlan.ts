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
  goal?: "giao-tiep" | "hsk" | "ca-hai";
  beginnerMode?: boolean;
  lessons?: Record<string, LessonProgress>;
}

/** Kế hoạch học trong ngày: ôn → học mới → giao tiếp/đọc → phát âm */
export function computeTodayPlan(p: PlanInput): PlanTask[] {
  const t = p.today ?? {};
  const pronCount = (t.speak ?? 0) + (t.pron ?? 0);
  const lvLabel = p.nextLesson.level === 7 ? "7–9" : String(p.nextLesson.level);
  const starterNext = p.beginnerMode && p.lessons ? getNextStarterDay(p.lessons) : null;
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
          detail: starterNext.title,
          href: `/lo-trinh/nhap-mon/${starterNext.day}/`,
          done: (t.learn ?? 0) >= 1,
        }
      : {
          id: "learn",
          title: `Học HSK ${lvLabel} · Bài ${p.nextLesson.lesson}`,
          detail: "10 từ mới: học thẻ rồi làm bài tập",
          href: `/lo-trinh/hsk/${p.nextLesson.level}/hoc/?bai=${p.nextLesson.lesson}`,
          done: (t.learn ?? 0) >= 1,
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
