"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sprout, BookOpen, MessagesSquare, GraduationCap, Layers, Clock } from "lucide-react";
import { useProgress, type LearnGoal } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

const TIME: [number, string, string][] = [[20, "5 phút", "Nhẹ nhàng"], [50, "10–15 phút", "Đều đặn"], [100, "20–30 phút", "Chăm chỉ"], [200, "Trên 45 phút", "Tăng tốc"]];

function Opt({ active, onClick, icon, title, desc }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <button onClick={onClick} className={`text-left rounded-2xl border-2 p-4 flex gap-3 transition ${active ? "border-primary bg-primary-soft/50" : "border-border hover:border-primary/50"}`}>
      <span className="text-primary shrink-0">{icon}</span>
      <span><span className="block font-bold">{title}</span><span className="block text-xs text-muted">{desc}</span></span>
    </button>
  );
}

/** Hướng dẫn lần đầu: chọn trình độ, mục tiêu, thời gian mỗi ngày */
export function Onboarding() {
  const pathname = usePathname();
  const mounted = useMounted();
  const onboarded = useProgress((s) => s.onboarded);
  const onboardingOpen = useProgress((s) => s.onboardingOpen);
  const complete = useProgress((s) => s.completeOnboarding);
  const closeOnboarding = useProgress((s) => s.closeOnboarding);
  const [step, setStep] = useState(0);
  const [beginner, setBeginner] = useState<boolean | null>(null);
  const [goal, setGoal] = useState<LearnGoal | null>(null);
  const [daily, setDaily] = useState(50);

  const visible = mounted && (!!onboardingOpen || (pathname === "/" && !onboarded));

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (onboarded) closeOnboarding();
        else complete(goal ?? "ca-hai", daily, beginner === true);
        setStep(0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onboarded, closeOnboarding, complete, goal, daily, beginner]);

  if (!visible) return null;

  const dismiss = () => {
    if (onboarded) closeOnboarding();
    else complete(goal ?? "ca-hai", daily, beginner === true);
    setStep(0);
  };

  const finish = () => {
    complete(goal ?? "ca-hai", daily, beginner === true);
    setStep(0);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div role="dialog" aria-modal="true" aria-label="Bắt đầu với NopoChin" className="card !bg-surface w-full max-w-lg p-6 shadow-2xl animate-pop">
        <div className="flex gap-1 mb-5">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-bg-soft"}`} />)}</div>
        {step === 0 && (
          <>
            <div className="han text-4xl text-primary">欢迎!</div>
            <h2 className="text-2xl font-extrabold mt-1">Chào mừng đến NopoChin</h2>
            <p className="text-muted mt-1 text-sm">Trả lời 3 câu hỏi nhanh để có lộ trình phù hợp với bạn.</p>
            <div className="grid gap-2 mt-5">
              <Opt active={beginner === true} onClick={() => setBeginner(true)} icon={<Sprout />} title="Tôi mới bắt đầu" desc="Chưa biết pinyin, thanh điệu" />
              <Opt active={beginner === false} onClick={() => setBeginner(false)} icon={<BookOpen />} title="Tôi đã biết một chút" desc="Biết pinyin, vài trăm từ" />
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h2 className="text-2xl font-extrabold">Mục tiêu của bạn?</h2>
            <div className="grid gap-2 mt-4">
              <Opt active={goal === "giao-tiep"} onClick={() => setGoal("giao-tiep")} icon={<MessagesSquare />} title="Giao tiếp" desc="Nói chuyện, du lịch, làm việc với người Trung" />
              <Opt active={goal === "hsk"} onClick={() => setGoal("hsk")} icon={<GraduationCap />} title="Thi HSK" desc="Lấy chứng chỉ HSK 3.0" />
              <Opt active={goal === "ca-hai"} onClick={() => setGoal("ca-hai")} icon={<Layers />} title="Cả hai" desc="Vừa giao tiếp vừa thi chứng chỉ" />
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h2 className="text-2xl font-extrabold">Mỗi ngày bạn học bao lâu?</h2>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {TIME.map(([xp, t, d]) => <Opt key={xp} active={daily === xp} onClick={() => setDaily(xp)} icon={<Clock />} title={t} desc={`${d} · ${xp} XP/ngày`} />)}
            </div>
            <p className="text-xs text-muted mt-3">Học ít mà đều mỗi ngày hiệu quả hơn học dồn. Bạn có thể đổi lại trong Cài đặt.</p>
          </>
        )}
        {step === 3 && (
          <>
            <h2 className="text-2xl font-extrabold">Lộ trình gợi ý cho bạn</h2>
            <ol className="mt-3 space-y-2 text-sm list-decimal list-inside">
              {beginner ? (
                <>
                  <li><b>Chặng 0 — 7 ngày đầu:</b> học khóa <b>7 Ngày Nhập Môn</b> (thanh điệu → bật hơi → vị trí lưỡi → bút thuận → câu đầu tiên).</li>
                  <li>Tốt nghiệp ngày 7 sẽ nối thẳng vào <b>HSK 1 · Bài 1</b>, mỗi ngày 10 từ.</li>
                </>
              ) : (
                <>
                  <li>Làm <b>thi vượt cấp HSK 1</b> để bỏ qua phần đã biết.</li>
                  <li>Học tiếp từ cấp phù hợp, mỗi ngày 1–2 bài.</li>
                </>
              )}
              <li>Mỗi ngày làm theo <b>Kế hoạch hôm nay</b> trên trang chủ: ôn thẻ → bài mới → {goal === "hsk" ? "bài đọc" : "giao tiếp"} → phát âm.</li>
            </ol>
            <div className="grid gap-2 mt-5">
              <Link href={beginner ? "/lo-trinh/nhap-mon/1/" : "/lo-trinh/hsk/1/vuot-cap"} onClick={finish} className="btn btn-primary">
                {beginner ? "Bắt đầu Ngày 1 Nhập môn" : "Làm thi vượt cấp HSK 1"}
              </Link>
              <button onClick={finish} className="btn btn-ghost">Để sau, vào trang chủ</button>
            </div>
          </>
        )}
        {step < 3 && (
          <div className="flex justify-between mt-6">
            <button onClick={() => (step === 0 ? dismiss() : setStep(step - 1))} className="text-sm text-muted hover:text-ink">{step === 0 ? "Bỏ qua" : "← Quay lại"}</button>
            <button disabled={(step === 0 && beginner === null) || (step === 1 && !goal)} onClick={() => setStep(step + 1)} className="btn btn-primary">Tiếp tục</button>
          </div>
        )}
      </div>
    </div>
  );
}
