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
  heard?: number;
  nextStep?: "study" | "quiz" | "complete";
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
  return { stage: 3, badge: "Chặng 3 · Nâng cao HSK 6–9" };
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
  const heard = Math.min(5, p.heard ?? 0);
  let talkTask: PlanTask;
  if (stage === 0) {
    talkTask = {
      id: "talk", title: "Nghe 5 âm tiết khác nhau trên Bảng Pinyin",
      detail: "Chọn 5 ô và nghe phát âm. Các thanh của cùng một âm tiết chỉ tính một lần.",
      href: "/cong-cu/bang-pinyin/", done: heard >= 5, progress: [heard, 5],
    };
  } else if (stage >= 2 && p.goal === "giao-tiep") {
    talkTask = {
      id: "talk", title: "Đạt 80% trong một bài giao tiếp",
      detail: stage === 3 ? "Gợi ý luyện đàm phán hợp đồng quốc tế" : "Chọn một hội thoại và làm bài tập cuối bài",
      href: stage === 3 ? "/giao-tiep/dam-phan-hop-dong-quoc-te/" : "/giao-tiep/",
      done: (t.dialogue ?? 0) >= 1,
    };
  } else if (stage === 3) {
    talkTask = {
      id: "talk", title: "Hoàn tất 1 bài Đọc Mở",
      detail: "Dán một đoạn tiếng Trung và đánh dấu đã đọc",
      href: "/doc/tu-nhap/", done: (t.immersion ?? 0) >= 1,
    };
  } else if (stage === 2) {
    talkTask = {
      id: "talk", title: "Chọn đúng 1 câu phân biệt từ gần nghĩa",
      detail: "So sánh sắc thái và chọn từ phù hợp với ngữ cảnh",
      href: "/cong-cu/tu-dong-nghia/", done: (t.synonym ?? 0) >= 1,
    };
  } else {
    talkTask = {
      id: "talk", title: "Hoàn tất 1 bài đọc hoặc bài giao tiếp",
      detail: "Đọc trong ngữ cảnh hoặc đạt 80% bài tập hội thoại",
      href: p.goal === "hsk" ? "/doc/" : "/giao-tiep/",
      done: !!(t.read || t.dialogue),
    };
  }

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
          title: "Viết luận / Dịch AI hoặc Đàm thoại",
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
      title: p.totalCards === 0 ? "Khởi động · Trả lời đúng 1 câu" : p.dueNow > 0 ? `Ôn ${p.dueNow} thẻ đến hạn` : "Ôn tập",
      detail: p.totalCards === 0 ? "Thử luyện số đếm. Khi có thẻ, bạn sẽ ôn theo lịch." : p.dueNow > 0 ? "Ôn đúng lúc sắp quên giúp nhớ lâu nhất" : "Đã ôn hết thẻ đến hạn hôm nay",
      href: p.totalCards === 0 ? "/cong-cu/so-dem/" : "/on-tap/",
      done: p.totalCards === 0 ? (t.correct ?? 0) >= 1 : p.dueNow === 0,
    },
    starterNext
      ? {
          id: "learn",
          title: learnedToday ? "Đã đạt mục tiêu bài mới hôm nay" : `Nhập môn Ngày ${starterNext.day}/7 · ${starterNext.badge.split("·")[1]?.trim() ?? ""}`,
          detail: learnedToday ? `Học tiếp Ngày ${starterNext.day}` : starterNext.title,
          href: `/lo-trinh/nhap-mon/${starterNext.day}/`,
          done: learnedToday,
        }
      : p.nextStep === "complete" ? {
          id: "learn",
          title: "Đã hoàn tất lộ trình · Làm đề tổng hợp",
          detail: "Nộp một đề có câu trả lời và xem lại những câu sai",
          href: "/thi-thu/",
          done: (t.mock ?? 0) >= 1,
        } : {
          id: "learn",
          title: learnedToday ? "Đã đạt mục tiêu bài mới hôm nay" : isQuizStep ? `Làm bài tập HSK ${lvLabel} · Bài ${safeLesson}` : `Học HSK ${lvLabel} · Bài ${safeLesson}`,
          detail: learnedToday
            ? `Học tiếp HSK ${lvLabel} · Bài ${safeLesson}`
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
