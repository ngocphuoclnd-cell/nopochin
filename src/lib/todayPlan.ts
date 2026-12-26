import { wordsInLesson } from "./levels";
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

/** Xác định chặng sư phạm hiện tại (0..3) để cá nhân hóa nhiệm vụ từ Số 0 -> Max Level HSK 9 */
export function resolveLearningStage(level: number, hasStarterLeft: boolean): {
  stage: 0 | 1 | 2 | 3;
  badge: string;
} {
  if (hasStarterLeft) return { stage: 0, badge: "Chặng 0 · Nhập môn từ số 0" };
  if (level <= 3) return { stage: 1, badge: "Chặng 1 · Nền tảng HSK 1–3" };
  if (level <= 5) return { stage: 2, badge: "Chặng 2 · Tăng tốc HSK 4–5" };
  return { stage: 3, badge: "Chặng 3 · Đỉnh cao C1–C2 (HSK 6–9)" };
}

/** Kế hoạch học trong ngày thích ứng 4 chặng: ôn FSRS → bài mới → đầu vào ngữ cảnh → đầu ra chủ động */
export function computeTodayPlan(p: PlanInput): PlanTask[] {
  const t = p.today ?? {};
  const pronCount = (t.speak ?? 0) + (t.pron ?? 0);
  const safeLevel = Math.max(1, Math.min(7, Math.floor(p.nextLesson.level) || 1));
  const safeLesson = Math.max(1, Math.floor(p.nextLesson.lesson) || 1);
  const lvLabel = safeLevel === 7 ? "7–9" : String(safeLevel);
  const starterNext = p.beginnerMode && p.lessons ? getNextStarterDay(p.lessons) : null;
  const { stage } = resolveLearningStage(safeLevel, !!starterNext);
  const learnedToday = (t.learn ?? 0) >= 1;
  const isQuizStep = p.nextStep === "quiz";

  // Nhiệm vụ 3 (Đầu vào & Ngữ cảnh) thích ứng theo chặng
  const talkTask: PlanTask =
    stage === 3
      ? {
          id: "talk",
          title: "Đọc Mở (Immersion) hoặc Văn viết 书面语",
          detail: "Dán bài báo thật tra 1 chạm hoặc nâng cấp 18 cặp khẩu ngữ → văn viết",
          href: p.goal === "giao-tiep" ? "/giao-tiep/dam-phan-hop-dong-quoc-te/" : "/doc/tu-nhap/",
          done: (t.read ?? 0) >= 1,
        }
      : stage === 2
        ? {
            id: "talk",
            title: p.goal === "giao-tiep" ? "Giao tiếp công sở & Phân biệt từ gần nghĩa" : "Đọc hiểu HSK 4–5 & Phân biệt 近义词",
            detail: "Chạm tra ngữ cảnh, tránh nhầm sắc thái các cặp từ đồng nghĩa",
            href: p.goal === "giao-tiep" ? "/giao-tiep/" : "/cong-cu/tu-dong-nghia/",
            done: (t.read ?? 0) >= 1,
          }
        : stage === 0
          ? {
              id: "talk",
              title: "Nghe Bảng Pinyin (400+ âm tiết)",
              detail: "Làm quen thanh mẫu, vận mẫu và 4 thanh chuẩn Bắc Kinh",
              href: "/cong-cu/bang-pinyin/",
              done: (t.read ?? 0) >= 1 || (t.pron ?? 0) >= 5,
            }
          : {
              id: "talk",
              title: p.goal === "hsk" ? "Đọc 1 bài hoặc 1 bài giao tiếp" : "1 bài giao tiếp hoặc bài đọc",
              detail: "Học câu trong ngữ cảnh, nhập vai nói theo",
              href: p.goal === "hsk" ? "/doc/" : "/giao-tiep/",
              done: (t.read ?? 0) >= 1,
            };

  // Nhiệm vụ 4 (Phát âm / Đầu ra chủ động) thích ứng theo chặng
  const options = [{ count: pronCount, goal: 10, unit: "lượt nói hoặc phát âm" }];
  if (stage >= 2) options.push({ count: t.translation ?? 0, goal: 2, unit: "bản dịch" });
  if (stage === 3) options.push({ count: t.essay ?? 0, goal: 1, unit: "bài viết" });
  const best = options.reduce((a, b) => b.count / b.goal > a.count / a.goal ? b : a);
  const output = {
    done: best.count >= best.goal,
    progress: [Math.min(best.count, best.goal), best.goal] as [number, number],
  };
  const pronTask: PlanTask =
    stage === 3
      ? {
          id: "pron",
          title: "Đầu ra C1–C2: Viết luận / Dịch AI hoặc Đàm thoại",
          detail: `1 bài viết hoặc 2 bản dịch đạt ≥ 50 điểm, hoặc 10 lượt nói/phát âm · ${best.unit}`,
          href: p.goal === "giao-tiep" ? "/cong-cu/tro-ly-ai/?tab=roleplay" : "/cong-cu/tro-ly-ai/?tab=essay",
          ...output,
        }
      : stage === 2
        ? {
            id: "pron",
            title: "Luyện nói Shadowing / Biên dịch Việt ↔ Trung",
            detail: `10 lượt nói/phát âm hoặc 2 bản dịch đạt ≥ 50 điểm · ${best.unit}`,
            href: "/cong-cu/tro-ly-ai/?tab=translate",
            ...output,
          }
        : {
            id: "pron",
            title: "Luyện phát âm 10 lượt",
            detail: "Đo thanh điệu – biến điệu, Shadowing, cặp âm hoặc số đếm",
            href: stage === 0 ? "/cong-cu/luyen-thanh-dieu/" : "/cong-cu/shadowing/",
            ...output,
          };

  return [
    {
      id: "review",
      title: p.totalCards === 0 ? "Ôn tập (chưa có thẻ)" : p.dueNow > 0 ? `Ôn ${p.dueNow} thẻ đến hạn` : "Ôn tập",
      detail: p.totalCards === 0 ? "Thẻ sẽ xuất hiện sau khi bạn học bài đầu tiên" : p.dueNow > 0 ? "Ôn đúng lúc sắp quên giúp nhớ lâu nhất" : "Đã ôn hết thẻ đến hạn hôm nay",
      href: "/on-tap/",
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
              : `${wordsInLesson(safeLevel, safeLesson)} từ mới · học thẻ rồi làm bài tập`,
          href: `/lo-trinh/hsk/${safeLevel}/${isQuizStep ? "bai-tap" : "hoc"}/?bai=${safeLesson}`,
          done: learnedToday,
        },
    talkTask,
    pronTask,
  ];
}
