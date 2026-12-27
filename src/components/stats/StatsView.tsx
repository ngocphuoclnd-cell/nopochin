"use client";
import { mockOutcome, getMockHistory } from "@/lib/assessment";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Flame, Sparkles, BookCheck, Brain, Target, AlertTriangle, Play, Trophy } from "lucide-react";
import { useProgress, computeStreak, shiftDay } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { State } from "@/lib/srs";
import { hardItems, heatmapDays } from "@/lib/stats";
import { todayKey } from "@/lib/date";
import type { Word } from "@/lib/types";
import { resolveItems } from "@/components/review/resolve";
import { meaningOf } from "@/lib/quiz";
import { useHz } from "@/components/common/Tone";
import grammarIndex from "@/data/grammar-index.json";
import { LEVELS, LEVEL_COLORS, levelLabel, lessonId, wordsInLesson } from "@/lib/levels";

function level(xp: number) {
  if (!xp) return "bg-bg-soft";
  if (xp < 20) return "bg-gold/30";
  if (xp < 50) return "bg-gold/60";
  if (xp < 100) return "bg-primary/60";
  return "bg-primary";
}

export function StatsView() {
  const mounted = useMounted();
  const s = useProgress();
  const hz = useHz();
  const [hardWords, setHardWords] = useState<Map<string, Word>>(new Map());
  const hard = useMemo(() => hardItems(s.cards, 3), [s.cards]);
  const [resolvedDone, setResolvedDone] = useState(false);

  useEffect(() => {
    if (!mounted || !hard.length) return;
    const st = useProgress.getState();
    resolveItems(hard, st.saved, st.decks).then((map) => {
      setHardWords(map);
      setResolvedDone(true);
    });
  }, [mounted, hard]);

  if (!mounted) {
    return (
      <div className="space-y-6 animate-pulse" aria-hidden>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="card p-4 h-[108px] bg-bg-soft/40" />
          ))}
        </div>
        <div className="card p-5 h-[360px] bg-bg-soft/40" />
        <div className="card p-5 h-[220px] bg-bg-soft/40" />
        <div className="card p-5 h-[140px] bg-bg-soft/40" />
      </div>
    );
  }

  const cards = Object.values(s.cards);
  const mature = cards.filter((c) => c.state === State.Review && c.stability >= 21).length;
  let correct = 0, answered = 0;
  for (let i = 0; i < 7; i++) { const d = s.activity[shiftDay(todayKey(), -i)]; correct += d?.correct ?? 0; answered += d?.answered ?? 0; }
  const starterDays = Object.entries(s.lessons).filter(([k, v]) => k.startsWith("starter-") && v.passed).length;
  const grammarDone = Object.entries(s.lessons).filter(([k, v]) => k.startsWith("g:") && v.passed).length;
  const chapters = Object.entries(s.lessons).filter(([k, v]) => k.startsWith("c:") && v.passed).length;
  const reads = Object.entries(s.lessons).filter(([k, v]) => (k.startsWith("r:") || k.startsWith("d:")) && v.passed).length;
  const visibleHard = resolvedDone ? hard.filter((id) => hardWords.has(id)) : hard;
  const grid = heatmapDays(15);
  const studyDays = Object.values(s.xpByDay).filter((v) => v > 0).length;

  // Bản đồ chinh phục từng cấp HSK 1–9 (đã học qua bài hoặc thi vượt cấp)
  const levelMastery = LEVELS.map((m) => {
    const byPlacement = m.level < (s.placement?.level ?? 1) && !s.skipped[m.level];
    const skipped = !!s.skipped[m.level] || byPlacement;
    let passedInLv = 0, learnedWords = 0, learnedLessons = 0, opened = 0;
    for (let i = 1; i <= m.lessonCount; i++) {
      const entry = s.lessons[lessonId(m.level, i)];
      if (entry?.learned) {
        learnedLessons++;
        learnedWords += wordsInLesson(m.level, i);
      }
      if (entry?.passed) passedInLv++;
      if (i === 1 || skipped || s.lessons[lessonId(m.level, i - 1)]?.passed) opened++;
    }
    const exempt = skipped ? m.lessonCount - passedInLv : 0;
    const pct = skipped ? 100 : Math.round(passedInLv / m.lessonCount * 100);
    return { ...m, passedInLv, byPlacement, skipped, pct, learnedWords, learnedLessons, opened, exempt };
  });
  const sum = (key: "learnedWords" | "learnedLessons" | "passedInLv" | "opened" | "exempt") =>
    levelMastery.reduce((n, m) => n + m[key], 0);
  const learnedWords = sum("learnedWords"), learnedLessons = sum("learnedLessons");
  const passedLessons = sum("passedInLv"), exempt = sum("exempt"), opened = sum("opened");
  const totalRoadmapLessons = LEVELS.reduce((a, m) => a + m.lessonCount, 0);
  const totalRoadmapDone = passedLessons + exempt;
  const overallMasteryPct = Math.min(100, Math.round((totalRoadmapDone / Math.max(1, totalRoadmapLessons)) * 100));
  const allMocks = getMockHistory(s.lessons);
  const mockHistory = allMocks.slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          [Flame, "Chuỗi ngày học", computeStreak(s.xpByDay), "text-primary"],
          [Sparkles, "Tổng XP", s.xp, "text-gold"],
          [BookCheck, "Từ trong bài đã học", learnedWords, "text-jade"],
          [Brain, "Thẻ nhớ lâu", mature, "text-primary"],
          [Target, "Chính xác 7 ngày", answered ? `${Math.round((correct / answered) * 100)}%` : "–", "text-jade"],
          [BookCheck, "Bài HSK đã qua", passedLessons, "text-ink"],
          [BookCheck, "Nhập môn 7 ngày", `${starterDays}/7`, "text-jade"],
          [BookCheck, "Ngữ pháp đã học", `${grammarDone}/${grammarIndex.length}`, "text-gold"],
          [BookCheck, "Chặng đã đạt", chapters, "text-ink"],
          [BookCheck, "Bài đọc / giao tiếp", reads, "text-ink"],
        ].map(([Icon, label, val, cls]) => {
          const I = Icon as typeof Flame;
          return (
            <div key={label as string} className="card p-4">
              <I size={18} className={cls as string} />
              <div className="text-2xl font-extrabold mt-2 tabular-nums">{val as string | number}</div>
              <div className="text-xs text-muted">{label as string}</div>
            </div>
          );
        })}
      </div>

      <section className="card p-5 space-y-4" data-testid="mastery-map">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Hành trình Từ Số 0 → Max Level HSK 9</div>
            <h2 className="text-xl font-extrabold mt-0.5">Bản đồ chinh phục 7 cấp HSK 3.0</h2>
          </div>
          <span className="pill bg-primary-soft text-primary font-bold tabular-nums">
            Gồm bài miễn · {overallMasteryPct}% ({totalRoadmapDone}/{totalRoadmapLessons} bài)
          </span>
        </div>

        <p data-testid="lesson-totals" className="text-sm text-muted">
          Đã học {learnedLessons} bài · Đã đạt {passedLessons} bài · Được miễn {exempt} bài · Đã mở {opened} bài.
          Tỷ lệ lộ trình tính cả bài đã đạt và bài được miễn.
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Link href="/lo-trinh/nhap-mon/" className="rounded-2xl border border-border bg-bg p-3 hover:border-primary transition space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Chặng 0 · Nhập môn 7 ngày</span>
              <span className="tabular-nums text-jade">{starterDays}/7 ngày</span>
            </div>
            <div className="h-2 rounded-full bg-bg-soft overflow-hidden">
              <div className="h-full rounded-full bg-jade transition-all" style={{ width: `${Math.round((starterDays / 7) * 100)}%` }} />
            </div>
          </Link>
          {levelMastery.map((m) => (
            <Link key={m.level} href={`/lo-trinh/hsk/${m.level}/`} className="rounded-2xl border border-border bg-bg p-3 hover:border-primary transition space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold gap-2">
                <span className="truncate">{levelLabel(m.level)} · {m.short}</span>
                <span className="tabular-nums shrink-0 text-muted">
                  {m.byPlacement ? "Đã vượt cấp theo xếp lớp" : m.skipped ? "Đã vượt cấp ✓" : `${m.passedInLv}/${m.lessonCount} bài (${m.pct}%)`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-bg-soft overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${m.pct}%`, background: LEVEL_COLORS[m.level] }} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex items-end justify-between mb-3">
          <h2 className="text-xl font-extrabold">Hoạt động 15 tuần</h2>
          <span className="text-xs text-muted">{studyDays} ngày có học</span>
        </div>
        <div className="flex gap-1 overflow-x-auto scrollbar-thin pb-1" data-testid="heatmap">
          <div className="flex flex-col gap-1 text-[10px] text-muted pr-1">{["T2", "", "T4", "", "T6", "", "CN"].map((l, i) => <span key={i} className="h-4 leading-4">{l}</span>)}</div>
          {grid.map((col, i) => (
            <div key={i} className="flex flex-col gap-1">
              {col.map((d) => (
                <span key={d.key} title={`${d.key}: ${s.xpByDay[d.key] ?? 0} XP`} className={`w-4 h-4 rounded-[4px] ${d.future ? "opacity-0" : level(s.xpByDay[d.key] ?? 0)}`} />
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1 text-[10px] text-muted mt-2">Ít {[0, 10, 30, 70, 150].map((x) => <span key={x} className={`w-3 h-3 rounded-[3px] ${level(x)}`} />)} Nhiều</div>
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-xl font-extrabold flex items-center gap-2"><Trophy size={18} className="text-gold" /> Lịch sử thi thử HSK ({allMocks.length})</h2>
          <Link href="/thi-thu" className="btn btn-ghost !py-2">Thi thử ngay</Link>
        </div>
        {mockHistory.length === 0 ? (
          <p className="text-sm text-muted">Chưa có bài thi thử nào. Thử sức với đề mô phỏng HSK 1–9 có tính giờ để kiểm tra cả Nghe, Đọc và Viết.</p>
        ) : (
          <div className="divide-y divide-border text-sm">
            {mockHistory.map((h) => (
              <div key={h.key} className="flex items-center justify-between py-2 gap-2">
                <span><b>{levelLabel(h.level)}</b> · <span className="text-muted">{h.at ? new Date(h.at).toLocaleString("vi-VN") : "—"}</span></span>
                <span className={`pill ${h.passed ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>{h.percent}% · {mockOutcome(h.level, h.passed)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-xl font-extrabold flex items-center gap-2"><AlertTriangle size={18} className="text-danger" /> Từ khó ({visibleHard.length})</h2>
          {visibleHard.length > 0 && <Link href="/on-tap/?kho=1" className="btn btn-primary !py-2"><Play size={15} /> Ôn riêng từ khó</Link>}
        </div>
        {visibleHard.length === 0 ? (
          <p className="text-sm text-muted">Chưa có từ nào bị quên từ 3 lần trở lên. Tiếp tục ôn tập đều đặn nhé!</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2">
            {visibleHard.map((id) => {
              const w = hardWords.get(id);
              return (
                <div key={id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2">
                  <span className="han text-2xl">{w ? hz(w) : "…"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{w?.py}</span>
                    <span className="block text-xs text-muted truncate">{w ? meaningOf(w) : ""}</span>
                  </span>
                  <span className="pill bg-danger-soft text-danger">quên {s.cards[id]?.lapses}×</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
