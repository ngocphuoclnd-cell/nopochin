"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Volume2, Target, CheckCircle2, XCircle, PenLine, Sparkles } from "lucide-react";
import { getNextStarterDay, type StarterDay } from "@/lib/starterCourse";
import { playPinyinSyllable } from "@/lib/pinyinAudio";
import { speak } from "@/lib/tts";
import { MouthDiagram } from "./MouthDiagram";
import { ToneContour } from "@/components/tools/ToneContour";
import { PitchRecorder } from "@/components/tools/PitchRecorder";
import { StrokePractice } from "@/components/hanzi/StrokePractice";
import { useDisplayZh } from "@/components/common/Tone";
import { useProgress } from "@/store/progress";

export function StarterLessonView({ day }: { day: StarterDay }) {
  const dzh = useDisplayZh();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [strokeChar, setStrokeChar] = useState<string | null>(null);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const logAnswer = useProgress((s) => s.logAnswer);
  const lessons = useProgress((s) => s.lessons);
  const alreadyPassed = !!lessons[day.id]?.passed;
  const nextRemainingDay = getNextStarterDay(lessons);

  const totalQ = day.quiz.length;
  const answeredCount = Object.keys(answers).length;
  const correctCount = day.quiz.filter((q, idx) => answers[idx] === q.answer).length;
  const score = totalQ ? correctCount / totalQ : 1;
  const passed = score >= 0.8;

  const handleSubmit = () => {
    if (answeredCount < totalQ) return;
    setSubmitted(true);
    day.quiz.forEach((q, idx) => logAnswer(answers[idx] === q.answer));
    recordQuiz(day.id, score);
    if (passed) logActivity("learn", 1);
    logActivity("pron", day.sounds.length ? 4 : 2);
    addXp(passed ? 25 : 10);
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-12 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/lo-trinh/nhap-mon/" className="btn btn-ghost !py-1.5 !px-3 text-xs">
          <ArrowLeft size={14} /> 7 ngày nhập môn
        </Link>
        {alreadyPassed && (
          <span className="pill bg-jade-soft text-jade text-xs font-bold">
            <CheckCircle2 size={13} /> Đã hoàn thành
          </span>
        )}
      </div>

      <div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="pill bg-primary text-on-primary">{day.badge}</span>
          <span className="pill bg-bg-soft text-muted">Ngày {day.day}/7 · {day.minutes} phút</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-3">{day.title}</h1>
        <p className="text-muted mt-1">{day.subtitle}</p>
      </div>

      {/* Mục tiêu */}
      <section className="rounded-2xl bg-gold-soft border border-gold/40 p-4 flex gap-3">
        <Target className="text-primary shrink-0 mt-0.5" size={20} />
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-primary">Mục tiêu sau {day.minutes} phút hôm nay</div>
          <p className="text-sm mt-1">{day.goal}</p>
        </div>
      </section>

      {/* Kiến thức cốt lõi */}
      <div className="space-y-4">
        {day.notes.map((n) => (
          <section key={n.heading} className="card p-5 space-y-2.5">
            <h2 className="text-lg font-extrabold text-primary">{n.heading}</h2>
            <ul className="space-y-2 text-sm list-disc list-inside leading-relaxed">
              {n.points.map((pt, i) => <li key={i} className="han-sans">{pt}</li>)}
            </ul>
          </section>
        ))}
      </div>

      {/* Sơ đồ khẩu hình SVG nếu bài có */}
      {day.diagram && (
        <div className="space-y-3">
          <MouthDiagram lockedMode={day.diagram} />
          {day.compareDiagram && <MouthDiagram lockedMode={day.compareDiagram} />}
        </div>
      )}

      {/* Phòng đo sóng âm Thanh điệu trực tiếp ngay trong Ngày 1 */}
      {day.day === 1 && <PitchRecorder />}

      {/* Bảng âm mẫu giọng chuẩn Bắc Kinh */}
      {day.sounds.length > 0 && (
        <section className="card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-primary">Bấm để nghe & nhại lại 3 lần</div>
              <h2 className="text-xl font-extrabold">Âm mẫu giọng chuẩn Bắc Kinh</h2>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {day.sounds.map((s) => (
              <button
                key={`${s.py}-${s.hz}`}
                onClick={() => playPinyinSyllable(s.syllableKey, s.tone, s.hz, 0.88)}
                className="rounded-2xl border border-border bg-bg hover:border-primary hover:bg-primary-soft/30 p-3 text-left transition group"
              >
                <div className="flex items-center justify-between">
                  <span className={`text-2xl font-extrabold t${s.tone}`}>{s.py}</span>
                  <Volume2 size={15} className="text-primary opacity-70 group-hover:opacity-100" />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="han text-2xl">{dzh(s.hz)}</span>
                  <ToneContour tones={[s.tone]} width={58} height={26} />
                </div>
                <div className="text-xs text-muted mt-1">{s.vi}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 7 Quy tắc bút thuận & luyện viết nét trực tiếp (Ngày 6) */}
      {day.strokeRules && (
        <section className="card p-5 space-y-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-primary">7 Quy tắc vàng khi viết chữ Hán</div>
            <h2 className="text-xl font-extrabold">Bấm vào từng chữ mẫu để tập viết theo thứ tự nét</h2>
          </div>
          <div className="grid gap-2.5">
            {day.strokeRules.map((r) => (
              <div key={r.ruleVi} className="rounded-2xl border border-border bg-bg p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm">{r.ruleVi} <span className="han-sans text-xs text-muted ml-1">({r.ruleZh})</span></div>
                  <p className="text-xs text-muted mt-0.5">{r.desc}</p>
                </div>
                <button
                  onClick={() => setStrokeChar(r.exampleHz)}
                  className="shrink-0 rounded-xl border border-primary/30 bg-surface hover:bg-primary-soft px-3 py-2 text-center transition"
                >
                  <span className="han text-2xl block text-primary leading-none">{dzh(r.exampleHz)}</span>
                  <span className="text-[10px] text-muted block mt-1">{r.exampleVi}</span>
                </button>
              </div>
            ))}
          </div>
          {day.strokeChars && (
            <div className="pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted mb-2">10 chữ Hán nền tảng — Bấm để luyện viết trên ô 米字格:</div>
              <div className="flex flex-wrap gap-2">
                {day.strokeChars.map((ch) => (
                  <button
                    key={ch}
                    onClick={() => setStrokeChar(ch)}
                    className="w-12 h-12 rounded-xl border border-border bg-surface hover:border-primary hover:text-primary han text-2xl grid place-items-center transition"
                  >
                    {dzh(ch)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Mẫu câu mở lời (Ngày 7) */}
      {day.phrases && (
        <section className="card p-5 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-primary">8 Câu tiếng Trung sinh tồn đầu tiên</div>
          <div className="divide-y divide-border">
            {day.phrases.map((p) => (
              <div key={p.hz} className="py-3 flex items-start justify-between gap-3">
                <div>
                  <div className="han text-2xl font-bold">{dzh(p.hz)}</div>
                  <div className="text-sm text-primary font-semibold">{p.py} <span className="text-xs text-muted font-normal ml-1">· Hán Việt: {p.hv}</span></div>
                  <div className="text-sm mt-0.5">{p.vi}</div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button onClick={() => speak(p.hz, { rate: 0.88 })} className="btn btn-ghost !py-1.5 !px-2.5 text-xs">
                    <Volume2 size={14} /> Nghe
                  </button>
                  <button onClick={() => speak(p.hz, { rate: 0.6 })} className="btn btn-ghost !py-1.5 !px-2.5 text-xs">
                    🐢 Chậm
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bài tập kiểm tra cuối ngày */}
      <section className="card p-5 md:p-6 space-y-5" data-testid="starter-quiz">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-primary">
              {day.day === 7
                ? "Kiểm tra tốt nghiệp khóa Nhập môn (Đạt ≥ 80% để vào HSK 1)"
                : "Kiểm tra cuối ngày (Đạt ≥ 80% để mở ngày tiếp theo)"}
            </div>
            <h2 className="text-xl font-extrabold">Bài tập thực hành ({totalQ} câu)</h2>
          </div>
          {day.strokeChars && (
            <button onClick={() => setStrokeChar(day.strokeChars![0])} className="btn btn-ghost !py-1.5 !px-3 text-xs">
              <PenLine size={13} /> Tập viết
            </button>
          )}
        </div>

        <div className="space-y-5">
          {day.quiz.map((q, qi) => {
            const picked = answers[qi];
            return (
              <div key={qi} className="rounded-2xl bg-bg border border-border p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="font-bold text-sm han-sans">
                    <span className="text-primary mr-1.5">Câu {qi + 1}.</span>{q.q}
                  </div>
                  {q.audio && (
                    <button
                      onClick={() => playPinyinSyllable(q.audio!.syllableKey, q.audio!.tone, q.audio!.hz, 0.85)}
                      className="btn btn-primary !py-1.5 !px-3 text-xs shrink-0"
                    >
                      <Volume2 size={14} /> Nghe mẫu
                    </button>
                  )}
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => {
                    const isPicked = picked === oi;
                    const isAnswer = q.answer === oi;
                    let cls = "border-border bg-surface hover:border-primary/60";
                    if (!submitted && isPicked) cls = "border-primary bg-primary-soft/50 font-semibold";
                    if (submitted && isAnswer) cls = "border-jade bg-jade-soft font-semibold";
                    if (submitted && isPicked && !isAnswer) cls = "border-danger bg-danger-soft";
                    return (
                      <button
                        key={oi}
                        disabled={submitted}
                        onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                        className={`rounded-xl border-2 p-2.5 text-left text-sm han-sans transition ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {submitted && (
                  <div className={`text-xs flex items-start gap-1.5 ${picked === q.answer ? "text-jade" : "text-danger"}`}>
                    {picked === q.answer ? <CheckCircle2 size={14} className="shrink-0 mt-0.5" /> : <XCircle size={14} className="shrink-0 mt-0.5" />}
                    <span className="text-ink han-sans">{q.explain}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {!submitted ? (
          <button
            disabled={answeredCount < totalQ}
            onClick={handleSubmit}
            data-testid="starter-submit"
            className="btn btn-primary w-full justify-center !py-3 disabled:opacity-45"
          >
            Nộp bài kiểm tra ({answeredCount}/{totalQ} câu)
          </button>
        ) : (
          <div className={`rounded-2xl p-5 border ${passed ? "bg-jade-soft/60 border-jade" : "bg-gold-soft border-gold"} space-y-3`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xl font-extrabold flex flex-wrap items-center gap-2">
                  <Sparkles size={18} className="text-primary" />
                  <span>Kết quả: {correctCount}/{totalQ} câu đúng ({Math.round(score * 100)}%)</span>
                  {passed && <span className="pill bg-jade text-white text-xs">+25 XP</span>}
                </div>
                <p className="text-sm text-muted mt-0.5">
                  {passed
                    ? !nextRemainingDay
                      ? "Chúc mừng bạn đã tốt nghiệp trọn khóa Nhập môn 7 ngày! Giờ bạn đã sẵn sàng chinh phục HSK 1 · Bài 1."
                      : day.day < 7
                        ? `Xuất sắc! Bạn đã hoàn thành Ngày ${day.day} và mở khóa Ngày ${day.day + 1}.`
                        : `Xuất sắc! Bạn đã hoàn thành Ngày 7. Hãy học nốt Ngày ${nextRemainingDay.day} để trọn vẹn cả 7 ngày nền tảng nhé!`
                    : "Cần đạt từ 80% để hoàn thành bài học. Xem lại lời giải phía trên rồi làm lại nhé!"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={handleRetry} className="btn btn-ghost">Làm lại bài tập</button>
              {passed && (
                <>
                  <Link
                    href={
                      !nextRemainingDay
                        ? "/lo-trinh/hsk/1/hoc/?bai=1"
                        : day.day < 7
                          ? `/lo-trinh/nhap-mon/${day.day + 1}/`
                          : `/lo-trinh/nhap-mon/${nextRemainingDay.day}/`
                    }
                    className="btn btn-primary"
                  >
                    {!nextRemainingDay
                      ? "Bắt đầu HSK 1 · Bài 1"
                      : day.day < 7
                        ? `Học tiếp Ngày ${day.day + 1}`
                        : `Hoàn tất Ngày ${nextRemainingDay.day}`}{" "}
                    <ArrowRight size={16} />
                  </Link>
                  <Link href="/" className="btn btn-ghost">
                    Về trang chủ
                  </Link>
                  {nextRemainingDay && day.day === 7 && (
                    <Link href="/lo-trinh/hsk/1/hoc/?bai=1" className="btn btn-ghost">
                      Vào HSK 1 · Bài 1 <ArrowRight size={15} />
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>

      <div className="flex justify-between gap-3">
        {day.day > 1 ? (
          <Link href={`/lo-trinh/nhap-mon/${day.day - 1}/`} className="btn btn-ghost">
            <ArrowLeft size={16} /> Ngày {day.day - 1}
          </Link>
        ) : <span />}
        {day.day < 7 ? (
          <Link href={`/lo-trinh/nhap-mon/${day.day + 1}/`} className="btn btn-ghost">
            Ngày {day.day + 1} <ArrowRight size={16} />
          </Link>
        ) : (
          <Link href="/lo-trinh/hsk/1/" className="btn btn-gold">
            Vào Lộ trình HSK 1 <ArrowRight size={16} />
          </Link>
        )}
      </div>

      {strokeChar && <StrokePractice chars={strokeChar} onClose={() => setStrokeChar(null)} />}
    </div>
  );
}
