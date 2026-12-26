"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Sprout, BookOpen, MessagesSquare, GraduationCap, Layers, Clock, Sparkles, Compass, Trophy } from "lucide-react";
import { useProgress, type LearnGoal } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { createPlacement, PLACEMENT_QUESTIONS, computePlacementLevel, type PlacementResult } from "@/lib/placement";
import { LEVELS, lessonId, levelLabel } from "@/lib/levels";

const TIME: [number, string, string][] = [
  [20, "5 phút", "Nhẹ nhàng"],
  [50, "10–15 phút", "Đều đặn"],
  [100, "20–30 phút", "Chăm chỉ"],
  [200, "Trên 45 phút", "Tăng tốc"],
];

type StartTier = "zero" | "basic" | "mid" | "advanced";

function Opt({ active, onClick, icon, title, desc }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-2xl border-2 p-3.5 flex gap-3 transition ${active ? "border-primary bg-primary-soft/50" : "border-border hover:border-primary/50"}`}
    >
      <span className="text-primary shrink-0 mt-0.5">{icon}</span>
      <span><span className="block font-bold text-sm sm:text-base">{title}</span><span className="block text-xs text-muted">{desc}</span></span>
    </button>
  );
}

/** Hướng dẫn lần đầu: chọn 1 trong 4 mốc xuất phát (0 -> HSK 9) hoặc làm bài Chẩn đoán Định vị 60 giây */
export function Onboarding() {
  const pathname = usePathname();
  const router = useRouter();
  const mounted = useMounted();
  const onboarded = useProgress((s) => s.onboarded);
  const onboardingOpen = useProgress((s) => s.onboardingOpen);
  const complete = useProgress((s) => s.completeOnboarding);
  const closeOnboarding = useProgress((s) => s.closeOnboarding);
  const skipLevel = useProgress((s) => s.skipLevel);
  const setLastLesson = useProgress((s) => s.setLastLesson);

  const [step, setStep] = useState(0);
  const [tier, setTier] = useState<StartTier | null>(null);
  const [goal, setGoal] = useState<LearnGoal | null>(null);
  const [daily, setDaily] = useState(50);

  // Trạng thái bài Chẩn đoán Định vị 60 giây
  const [questions, setQuestions] = useState(PLACEMENT_QUESTIONS);
  const [diagMode, setDiagMode] = useState(false);
  const [diagIdx, setDiagIdx] = useState(0);
  const [diagAnswers, setDiagAnswers] = useState<(number | null)[]>(() => PLACEMENT_QUESTIONS.map(() => null));
  const [diagResult, setDiagResult] = useState<PlacementResult | null>(null);

  const visible = mounted && (!!onboardingOpen || (pathname === "/" && !onboarded));
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(visible, dialogRef);

  const resetLocal = () => {
    setStep(0);
    setDiagMode(false);
    setDiagIdx(0);
    setDiagAnswers(PLACEMENT_QUESTIONS.map(() => null));
    setDiagResult(null);
  };

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (onboarded) closeOnboarding();
        else complete(goal ?? "ca-hai", daily, tier === "zero");
        resetLocal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onboarded, closeOnboarding, complete, goal, daily, tier]);

  if (!visible) return null;

  const targetLevelFromChoice = (): number => {
    if (diagResult) return diagResult.level;
    if (tier === "mid") return 3;
    if (tier === "advanced") return 5;
    if (tier === "basic") return 2;
    return 1;
  };

  const applyTierPlacement = () => {
    const targetLv = targetLevelFromChoice();
    const isBeginner = !diagResult && tier === "zero";
    if (!isBeginner && targetLv > 1) {
      const toSkip = diagResult ? diagResult.skipLevels : Array.from({ length: targetLv - 1 }, (_, i) => i + 1);
      for (const lv of toSkip) {
        const meta = LEVELS.find((m) => m.level === lv);
        const ids = Array.from({ length: meta?.lessonCount ?? 0 }, (_, idx) => lessonId(lv, idx + 1));
        skipLevel(lv, ids);
      }
      setLastLesson(targetLv, 1);
    }
    complete(goal ?? "ca-hai", daily, isBeginner);
    resetLocal();
  };

  const dismiss = () => {
    if (onboarded) closeOnboarding();
    else complete(goal ?? "ca-hai", daily, tier === "zero");
    resetLocal();
  };

  const handleDiagPick = (optIdx: number) => {
    (document.activeElement as HTMLElement | null)?.blur();
    const nextAns = diagAnswers.map((a, i) => (i === diagIdx ? optIdx : a));
    setDiagAnswers(nextAns);
    if (diagIdx + 1 < PLACEMENT_QUESTIONS.length) {
      setDiagIdx(diagIdx + 1);
    } else {
      const res = computePlacementLevel(nextAns, questions);
      setDiagResult(res);
      setTier(res.level === 1 ? "zero" : res.level === 2 ? "basic" : res.level <= 4 ? "mid" : "advanced");
      setDiagMode(false);
      setStep(1);
    }
  };

  const chosenLevel = targetLevelFromChoice();
  const isZero = !diagResult && tier === "zero";
  const primaryHref = isZero
    ? "/lo-trinh/nhap-mon/1/"
    : chosenLevel >= 6
      ? "/doc/tu-nhap/"
      : `/lo-trinh/hsk/${chosenLevel}/hoc/?bai=1`;
  const primaryLabel = isZero
    ? "Bắt đầu Ngày 1 Nhập môn"
    : chosenLevel >= 6
      ? "Vào Phòng Đọc Mở & Lộ trình HSK 6–9"
      : `Vào thẳng ${levelLabel(chosenLevel)} · Bài 1`;

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Bắt đầu với NopoChin"
        className="card !bg-surface w-full max-w-lg max-h-[92dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl animate-pop outline-none"
      >
        {/* Chế độ làm bài Chẩn đoán Định vị 60 giây */}
        {diagMode ? (
          <div className="space-y-4" data-testid="placement-quiz">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="pill bg-primary text-on-primary font-bold">
                Chẩn đoán 60s · Câu {diagIdx + 1}/{PLACEMENT_QUESTIONS.length} ({questions[diagIdx].levelTag})
              </span>
              <button type="button" onClick={() => setDiagMode(false)} className="hover:text-ink font-semibold">
                ← Quay lại
              </button>
            </div>
            <div className="h-1.5 rounded-full bg-bg-soft overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${((diagIdx + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
              />
            </div>
            <div>
              <div className="text-xs text-muted font-semibold">{questions[diagIdx].promptVi}</div>
              <div className="han-sans text-xl sm:text-2xl font-bold mt-1.5 leading-relaxed">
                {questions[diagIdx].zh}
              </div>
            </div>
            <div className="grid gap-2">
              {questions[diagIdx].options.map((opt, idx) => (
                <button
                  key={`${questions[diagIdx].id}-${idx}`}
                  type="button"
                  data-testid={`placement-opt-${idx}`}
                  onClick={() => handleDiagPick(idx)}
                  className="text-left rounded-2xl border-2 border-border hover:border-primary hover:bg-primary-soft/35 p-3 text-sm han-sans font-medium transition"
                >
                  <span className="font-bold text-primary mr-2">{String.fromCharCode(65 + idx)}.</span>
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="flex gap-1 mb-5">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-bg-soft"}`} />
              ))}
            </div>

            {step === 0 && (
              <>
                <div className="han text-4xl text-primary">欢迎!</div>
                <h2 className="text-2xl font-extrabold mt-1">Chào mừng đến NopoChin</h2>
                <p className="text-muted mt-1 text-sm">Chọn mốc trình độ hiện tại hoặc làm nhanh 6 câu chẩn đoán 60 giây để nhảy đúng chặng HSK 1–9.</p>
                <div className="grid gap-2 mt-4">
                  <Opt active={tier === "zero"} onClick={() => { setTier("zero"); setDiagResult(null); }} icon={<Sprout size={20} />} title="Tôi mới bắt đầu (Từ số 0)" desc="Chưa biết Pinyin, thanh điệu — vào khóa 7 Ngày Nhập Môn" />
                  <Opt active={tier === "basic"} onClick={() => { setTier("basic"); setDiagResult(null); }} icon={<BookOpen size={20} />} title="Sơ cấp (HSK 1–2)" desc="Đã biết Pinyin & vài trăm từ cơ bản" />
                  <Opt active={tier === "mid"} onClick={() => { setTier("mid"); setDiagResult(null); }} icon={<Compass size={20} />} title="Trung cấp (HSK 3–4)" desc="Mở khóa HSK 1–2, học thẳng HSK 3–4 & Từ đồng nghĩa" />
                  <Opt active={tier === "advanced"} onClick={() => { setTier("advanced"); setDiagResult(null); }} icon={<Trophy size={20} />} title="Cao cấp (HSK 5–9 · C1–C2)" desc="Mở khóa HSK 1–4, vào thẳng HSK 5–9, Đọc Mở & Viết luận AI" />
                </div>
                <button
                  type="button"
                  data-testid="start-placement-btn"
                  onClick={() => {
                    setQuestions(createPlacement());
                    setDiagIdx(0);
                    setDiagAnswers(PLACEMENT_QUESTIONS.map(() => null));
                    setDiagMode(true);
                  }}
                  className="mt-3 w-full rounded-2xl border border-gold/60 bg-gold-soft/65 hover:bg-gold-soft px-4 py-2.5 text-xs sm:text-sm font-bold text-ink flex items-center justify-center gap-2 transition"
                >
                  <Sparkles size={15} className="text-primary" /> Không chắc trình độ? Làm bài chẩn đoán nhanh 60 giây (6 câu)
                </button>
              </>
            )}

            {step === 1 && (
              <>
                {diagResult && (
                  <div className="mb-4 rounded-2xl bg-jade-soft/55 border border-jade/40 p-3.5 text-xs space-y-1" data-testid="placement-result-banner">
                    <div className="font-extrabold text-jade text-sm">
                      ✓ Kết quả chẩn đoán: {diagResult.correctCount}/{diagResult.total} câu đúng → {diagResult.badgeVi}
                    </div>
                    <p className="text-ink/90">{diagResult.summaryVi}</p>
                  </div>
                )}
                <h2 className="text-2xl font-extrabold">Mục tiêu của bạn?</h2>
                <div className="grid gap-2 mt-4">
                  <Opt active={goal === "giao-tiep"} onClick={() => setGoal("giao-tiep")} icon={<MessagesSquare />} title="Giao tiếp" desc="Nói chuyện, du lịch, làm việc với người Trung" />
                  <Opt active={goal === "hsk"} onClick={() => setGoal("hsk")} icon={<GraduationCap />} title="Thi HSK" desc="Lấy chứng chỉ HSK 3.0 (từ HSK 1 đến HSK 9)" />
                  <Opt active={goal === "ca-hai"} onClick={() => setGoal("ca-hai")} icon={<Layers />} title="Cả hai" desc="Vừa giao tiếp tự tin vừa đạt chứng chỉ cao" />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <h2 className="text-2xl font-extrabold">Mỗi ngày bạn học bao lâu?</h2>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  {TIME.map(([xp, t, d]) => (
                    <Opt key={xp} active={daily === xp} onClick={() => setDaily(xp)} icon={<Clock />} title={t} desc={`${d} · ${xp} XP/ngày`} />
                  ))}
                </div>
                <p className="text-xs text-muted mt-3">Học ít mà đều mỗi ngày hiệu quả hơn học dồn. Bạn có thể đổi lại trong Cài đặt.</p>
              </>
            )}

            {step === 3 && (
              <>
                <h2 className="text-2xl font-extrabold">Lộ trình cá nhân hóa cho bạn</h2>
                <ol className="mt-3 space-y-2 text-sm list-decimal list-inside">
                  {isZero ? (
                    <>
                      <li><b>Chặng 0 — 7 ngày đầu:</b> học khóa <b>7 Ngày Nhập Môn</b> (4 thanh điệu → âm bật hơi → vị trí lưỡi → thứ tự nét chữ → 8 câu chào hỏi đầu tiên).</li>
                      <li>Tốt nghiệp ngày 7 sẽ nối thẳng vào <b>HSK 1 · Bài 1</b>, mỗi ngày 10 từ.</li>
                    </>
                  ) : (
                    <>
                      <li>Hệ thống tự động mở khóa sẵn <b>{chosenLevel > 1 ? `HSK 1–${chosenLevel - 1}` : "HSK 1"}</b> để bạn vào thẳng <b>{levelLabel(chosenLevel)}</b> (vẫn có thể làm <Link href={`/lo-trinh/hsk/${chosenLevel}/vuot-cap/`} onClick={applyTierPlacement} className="text-primary underline">thi vượt cấp</Link> nếu muốn nhảy tiếp).</li>
                      <li><b>Kế hoạch hôm nay</b> trên trang chủ sẽ tự động điều chỉnh theo trình độ {levelLabel(chosenLevel)} của bạn.</li>
                    </>
                  )}
                  <li>
                    Chu trình hằng ngày: Ôn thẻ thông minh (FSRS) → Bài mới →{" "}
                    {chosenLevel >= 6
                      ? "Phòng Đọc Mở & Văn viết 书面语 → Viết luận / Đàm thoại 16 lượt AI."
                      : chosenLevel >= 4
                        ? "Đọc hiểu & Từ đồng nghĩa 近义词 → Đặt câu / Biên dịch AI."
                        : isZero
                          ? "Nghe Bảng Pinyin → Luyện đọc chuẩn 4 thanh điệu."
                          : `${goal === "hsk" ? "Bài đọc" : "Giao tiếp"} → Luyện thanh điệu & nói nhại (Shadowing).`}
                  </li>
                </ol>
                <div className="grid gap-2 mt-5">
                  <Link href={primaryHref} onClick={applyTierPlacement} className="btn btn-primary">
                    {primaryLabel}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      applyTierPlacement();
                      if (pathname !== "/") router.push("/");
                    }}
                    className="btn btn-ghost"
                  >
                    Để sau, vào trang chủ
                  </button>
                </div>
              </>
            )}

            {step < 3 && (
              <div className="flex justify-between mt-6">
                <button type="button" onClick={() => (step === 0 ? dismiss() : setStep(step - 1))} className="text-sm text-muted hover:text-ink">
                  {step === 0 ? "Bỏ qua" : "← Quay lại"}
                </button>
                <button
                  type="button"
                  disabled={(step === 0 && tier === null) || (step === 1 && !goal)}
                  onClick={() => setStep(step + 1)}
                  className="btn btn-primary"
                >
                  Tiếp tục
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
