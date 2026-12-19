"use client";
import Link from "next/link";
import { CheckCircle2, Clock, ArrowRight, Sparkles, Volume2 } from "lucide-react";
import { STARTER_DAYS, countCompletedStarterDays, getNextStarterDay } from "@/lib/starterCourse";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { RoadmapTabs } from "@/components/roadmap/RoadmapTabs";
import { MouthDiagram } from "./MouthDiagram";

export function StarterHub() {
  const mounted = useMounted();
  const lessons = useProgress((s) => s.lessons);
  const doneCount = mounted ? countCompletedStarterDays(lessons) : 0;
  const nextStarter = mounted ? getNextStarterDay(lessons) : STARTER_DAYS[0];

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Chặng 0 · Dành cho người mới từ con số 0</div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">7 Ngày Nhập Môn Tiếng Trung</h1>
          <p className="text-muted mt-2 max-w-2xl">
            Đừng vội học chữ Hán khi chưa nghe chuẩn thanh điệu và đặt đúng vị trí lưỡi. Mỗi ngày chỉ 8–10 phút cầm tay chỉ việc:
            từ 4 thanh điệu, âm bật hơi, âm cong lưỡi tới 7 quy tắc viết chữ Hán và 8 câu mở lời đầu tiên.
          </p>
        </div>
        <RoadmapTabs active="starter" />
      </div>

      {/* Thanh tiến độ khóa 7 ngày */}
      <section className="rounded-[26px] bg-primary text-on-primary pattern-cloud p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <span className="pill bg-white/15 text-gold border border-gold/30">
            <Sparkles size={13} /> Tiến độ nhập môn: {doneCount}/7 ngày hoàn thành
          </span>
          <h2 className="text-2xl md:text-3xl font-extrabold">
            {!nextStarter
              ? "Tuyệt vời! Bạn đã tốt nghiệp khóa Nhập môn 7 ngày 🎉"
              : `Hôm nay học tiếp: Ngày ${nextStarter.day} — ${nextStarter.title}`}
          </h2>
          <div className="h-2.5 rounded-full bg-white/15 overflow-hidden max-w-md">
            <div className="h-full bg-gold rounded-full transition-all" style={{ width: `${(doneCount / 7) * 100}%` }} />
          </div>
        </div>
        <Link
          href={!nextStarter ? "/lo-trinh/hsk/1/hoc/?bai=1" : `/lo-trinh/nhap-mon/${nextStarter.day}/`}
          className="btn btn-gold shrink-0"
        >
          {!nextStarter ? "Vào học HSK 1 · Bài 1" : `Bắt đầu Ngày ${nextStarter.day}`} <ArrowRight size={16} />
        </Link>
      </section>

      {/* Danh sách 7 ngày */}
      <section className="grid gap-3">
        {STARTER_DAYS.map((d, idx) => {
          const prog = mounted ? lessons[d.id] : undefined;
          const passed = !!prog?.passed;
          const unlocked = idx === 0 || !mounted || !!lessons[STARTER_DAYS[idx - 1].id]?.passed || passed;
          return (
            <Link
              key={d.id}
              href={`/lo-trinh/nhap-mon/${d.day}/`}
              data-testid={`starter-day-${d.day}`}
              className={`card p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between transition hover:shadow-md ${
                passed ? "border-jade/50 bg-jade-soft/20" : unlocked ? "hover:border-primary" : "opacity-85"
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl grid place-items-center font-extrabold text-lg shrink-0 ${
                    passed ? "bg-jade text-white" : unlocked ? "bg-primary text-on-primary" : "bg-bg-soft text-muted"
                  }`}
                >
                  {passed ? <CheckCircle2 size={22} /> : d.day}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="pill bg-gold-soft text-ink">{d.badge}</span>
                    <span className="text-muted inline-flex items-center gap-1"><Clock size={12} /> {d.minutes} phút</span>
                    {d.sounds.length > 0 && <span className="text-muted inline-flex items-center gap-1"><Volume2 size={12} /> {d.sounds.length} âm mẫu</span>}
                    {prog?.best !== undefined && (
                      <span className="text-jade font-bold">Điểm cao nhất: {Math.round(prog.best * 100)}%</span>
                    )}
                  </div>
                  <h3 className="text-lg md:text-xl font-extrabold mt-1">{d.title}</h3>
                  <p className="text-sm text-muted mt-0.5">{d.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:shrink-0 self-end sm:self-center">
                <span className={`btn !py-2 !px-4 text-xs ${passed ? "btn-ghost" : unlocked ? "btn-primary" : "btn-ghost"}`}>
                  {passed ? "Ôn lại" : unlocked ? "Học ngay" : "Xem trước"} <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Sơ đồ khẩu hình xem nhanh */}
      <MouthDiagram initial="zhchsh" />
    </div>
  );
}
