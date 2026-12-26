"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, Lock, PenLine, Ear, Star, Trophy, Zap, ShieldCheck, Printer, Search, Volume2, MessagesSquare, BookOpenText } from "lucide-react";
import { loadLevel } from "@/lib/data";
import { dialoguesForLevel, readingsForLevel } from "@/lib/crossLinks";
import { speak } from "@/lib/tts";
import { useHz } from "@/components/common/Tone";
import { stripTones } from "@/lib/pinyin";
import { LEVELS, LEVEL_COLORS, LEVEL_TEXT_COLORS, levelLabel, chapterKey } from "@/lib/levels";
import type { LevelData, LevelMeta, Lesson } from "@/lib/types";
import { useProgress, type LessonProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { useLevelStats } from "./LevelOverview";
import { RoadmapTabs } from "./RoadmapTabs";

const CHAPTER = 10;

export function isUnlocked(lessons: Record<string, LessonProgress>, levelData: LevelData, idx: number, skipped: boolean) {
  if (idx === 1 || skipped) return true;
  const prev = levelData.lessons[idx - 2];
  return !!lessons[prev.id]?.passed;
}

function SidebarItem({ meta, active }: { meta: LevelMeta; active: boolean }) {
  const mounted = useMounted();
  const { passed, pct } = useLevelStats(meta.level, meta.lessonCount);
  const color = LEVEL_COLORS[meta.level];
  return (
    <Link
      href={`/lo-trinh/hsk/${meta.level}`}
      className={`flex items-center gap-3 p-3 rounded-2xl border transition ${active ? "bg-primary-soft border-primary/30" : "border-transparent hover:bg-bg-soft"}`}
    >
      <span className="w-10 h-10 rounded-xl grid place-items-center text-white font-extrabold shrink-0" style={{ background: color }}>
        {meta.level === 7 ? "7+" : meta.level}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-sm">{levelLabel(meta.level)} · {meta.short}</span>
        <span className="block text-[11px] text-muted">{mounted ? passed : 0}/{meta.lessonCount} bài · {meta.wordCount} từ</span>
        <span className="block h-1 rounded-full bg-bg-soft mt-1 overflow-hidden">
          <span className="block h-full rounded-full" style={{ width: `${(mounted ? pct : 0) * 100}%`, background: color }} />
        </span>
      </span>
    </Link>
  );
}

export function LevelView({ meta }: { meta: LevelMeta }) {
  const hz = useHz();
  const [data, setData] = useState<LevelData | null>(null);
  const [error, setError] = useState(false);
  const mounted = useMounted();
  const lessons = useProgress((s) => s.lessons);
  const skipped = useProgress((s) => !!s.skipped[meta.level]);
  const stats = useLevelStats(meta.level, meta.lessonCount);

  useEffect(() => {
    loadLevel(meta.level).then(setData).catch(() => setError(true));
  }, [meta.level]);

  // bài hiện tại = bài đầu tiên chưa qua
  const current = useMemo(() => {
    if (!data) return 1;
    const i = data.lessons.findIndex((l) => !lessons[l.id]?.passed);
    return i < 0 ? data.lessons.length : i + 1;
  }, [data, lessons]);

  const chapters = useMemo(() => {
    if (!data) return [];
    const out: Lesson[][] = [];
    for (let i = 0; i < data.lessons.length; i += CHAPTER) out.push(data.lessons.slice(i, i + CHAPTER));
    return out;
  }, [data]);

  const [openChapter, setOpenChapter] = useState<number | null>(null);
  const [wordQuery, setWordQuery] = useState("");
  const [oldFilter, setOldFilter] = useState<"all" | "hsk2" | "new3">("all");
  const activeChapter = openChapter ?? Math.floor((current - 1) / CHAPTER);

  const filteredWords = useMemo(() => {
    if (!data) return null;
    const q = wordQuery.trim().toLowerCase();
    if (!q && oldFilter === "all") return null;
    const qPlain = stripTones(q);
    const out: { lessonIndex: number; unlocked: boolean; word: Lesson["words"][number] }[] = [];
    for (const l of data.lessons) {
      const unlocked = isUnlocked(lessons, data, l.index, skipped);
      for (const w of l.words) {
        if (oldFilter === "hsk2" && !w.old) continue;
        if (oldFilter === "new3" && w.old) continue;
        if (q) {
          const hit =
            w.hz.includes(q) ||
            (w.tr?.includes(q) ?? false) ||
            w.py.toLowerCase().includes(q) ||
            stripTones(w.py.toLowerCase()).replace(/\s+/g, "").includes(qPlain.replace(/\s+/g, "")) ||
            (w.hv?.toLowerCase().includes(q) ?? false) ||
            w.vi.some((m) => m.toLowerCase().includes(q));
          if (!hit) continue;
        }
        out.push({ lessonIndex: l.index, unlocked, word: w });
      }
    }
    return out;
  }, [data, wordQuery, oldFilter, lessons, skipped]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 overflow-x-clip">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-xs font-bold tracking-[0.2em] uppercase" style={{ color: LEVEL_TEXT_COLORS[meta.level] }}>● Lộ trình từ vựng · {meta.short}</div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-1">{levelLabel(meta.level)}</h1>
          <p className="text-muted mt-1">{meta.desc}</p>
        </div>
        <RoadmapTabs active="vocab" />
      </div>

      <div className="grid lg:grid-cols-[300px_1fr] gap-6 items-start">
        <aside className="hidden lg:block sticky top-20">
          <div className="rounded-[24px] bg-primary text-on-primary p-5 pattern-cloud">
            <div className="text-[11px] font-bold tracking-[0.2em] text-gold uppercase">Thư viện HSK 3.0</div>
            <div className="text-2xl font-extrabold mt-1">Chọn cấp độ</div>
            <div className="text-xs text-on-primary/70">7 cấp · {LEVELS.reduce((a, l) => a + l.wordCount, 0).toLocaleString("vi-VN")} từ</div>
          </div>
          <div className="card p-2 mt-3 space-y-1">
            {LEVELS.map((l) => <SidebarItem key={l.level} meta={l} active={l.level === meta.level} />)}
          </div>
        </aside>

        <section className="card p-4 md:p-6 space-y-5 min-w-0">
          {/* mobile level switch */}
          <div className="lg:hidden flex flex-wrap gap-1.5">
            {LEVELS.map((l) => (
              <Link key={l.level} href={`/lo-trinh/hsk/${l.level}`} className={`pill shrink-0 !px-2.5 !py-1 text-xs ${l.level === meta.level ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>
                {levelLabel(l.level)}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-2xl border border-border overflow-hidden text-sm">
              <div className="px-4 py-2"><b className="text-lg">{mounted ? stats.passed : 0}</b><span className="text-muted">/{meta.lessonCount} bài</span></div>
              <div className="px-4 py-2 border-l border-border flex items-center gap-1"><b className="text-lg">{mounted ? stats.stars : 0}</b><span className="text-muted">/{meta.lessonCount * 3}</span><Star size={14} className="text-gold fill-gold" /></div>
            </div>
            {mounted && current > 1 && (
              <Link href={`/lo-trinh/hsk/${meta.level}/hoc/?bai=${current}`} className="btn btn-primary ml-auto">Học tiếp Bài {current}</Link>
            )}
          </div>

          <div className="rounded-2xl banner-night p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <div>
              <div className="text-lg font-extrabold flex items-center gap-2"><Trophy size={18} className="text-gold" /> Thi vượt cấp {levelLabel(meta.level)}</div>
              <div className="text-sm banner-night-sub">30 câu ngẫu nhiên trong toàn cấp. Đúng từ 85% trở lên sẽ mở khóa mọi bài của cấp này.</div>
            </div>
            <Link href={`/lo-trinh/hsk/${meta.level}/vuot-cap/`} className="btn banner-night-btn shrink-0">{mounted && skipped ? "Đã vượt cấp ✓" : "Làm bài thi"}</Link>
          </div>

          {error && <div className="text-danger">Không tải được dữ liệu. Kiểm tra kết nối và thử lại.</div>}
          {!data && !error && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-2xl bg-bg-soft animate-pulse" />)}</div>}

          {data && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  value={wordQuery}
                  onChange={(e) => setWordQuery(e.target.value)}
                  placeholder={`Tìm từ trong ${levelLabel(meta.level)} (chữ Hán, pinyin, Hán Việt, nghĩa)…`}
                  className="w-full rounded-xl border border-border bg-bg pl-9 pr-3 py-2 text-sm outline-none focus:border-primary han-sans"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["all", "Tất cả"],
                  ["hsk2", "Có ở HSK 2.0 cũ"],
                  ["new3", "Mới ở HSK 3.0"],
                ] as const).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setOldFilter(k)}
                    className={`pill shrink-0 !px-3 !py-1.5 ${oldFilter === k ? "bg-primary text-on-primary" : "bg-bg-soft"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredWords && (
            <div className="rounded-2xl border border-border bg-bg p-3.5 space-y-2.5" data-testid="level-filter-results">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Tìm thấy <b className="text-ink">{filteredWords.length}</b> từ phù hợp</span>
                <button onClick={() => { setWordQuery(""); setOldFilter("all"); }} className="text-primary font-bold">Xóa bộ lọc</button>
              </div>
              {filteredWords.length === 0 ? (
                <div className="text-sm text-muted py-2">Không có từ nào trong cấp này khớp với bộ lọc hiện tại.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1 scrollbar-thin [&>*]:min-w-0">
                  {filteredWords.slice(0, 60).map(({ lessonIndex, unlocked, word }) => (
                    <div key={word.id} className="rounded-xl border border-border bg-surface p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 overflow-hidden">
                      <button onClick={() => speak(word.hz)} className="han text-2xl font-bold hover:text-primary shrink-0" title="Nghe phát âm">
                        {hz(word)}
                      </button>
                      <div className="min-w-0 flex-1 basis-[120px]">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-semibold">{word.py}</span>
                          {word.hv && <span className="text-muted uppercase">· {word.hv}</span>}
                          {word.old ? (
                            <span className="pill bg-gold-soft !text-[10px] !py-0 !px-1.5 whitespace-nowrap shrink-0">2.0 Cấp {word.old}</span>
                          ) : (
                            <span className="pill bg-primary-soft text-primary !text-[10px] !py-0 !px-1.5 whitespace-nowrap shrink-0">Mới 3.0</span>
                          )}
                        </div>
                        <div className="text-xs text-muted truncate">{word.vi[0] ?? word.en[0]}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-auto">
                        <button onClick={() => speak(word.hz)} aria-label={`Nghe ${word.hz}`} className="p-1 text-muted hover:text-primary">
                          <Volume2 size={14} />
                        </button>
                        {unlocked ? (
                          <Link href={`/lo-trinh/hsk/${meta.level}/hoc/?bai=${lessonIndex}`} className="pill bg-primary text-on-primary !text-[11px] whitespace-nowrap">
                            Bài {lessonIndex}
                          </Link>
                        ) : (
                          <span className="pill bg-bg-soft text-muted !text-[11px] whitespace-nowrap">Bài {lessonIndex}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {data && chapters.map((chap, ci) => {
            const open = ci === activeChapter;
            const first = chap[0].index, last = chap[chap.length - 1].index;
            const done = chap.filter((l) => lessons[l.id]?.passed).length;
            return (
              <div key={ci} className="rounded-2xl border border-border overflow-hidden">
                <button onClick={() => setOpenChapter(open ? -1 : ci)} className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-bg-soft/60 hover:bg-bg-soft text-left">
                  <span>
                    <span className="font-extrabold">Chặng {ci + 1}</span>
                    <span className="text-sm text-muted"> · Bài {first}–{last}</span>
                  </span>
                  <span className="flex items-center gap-3 text-sm text-muted">
                    {mounted && lessons[chapterKey(meta.level, ci + 1)]?.passed && <span className="pill bg-jade-soft text-jade"><ShieldCheck size={12} /> Đạt</span>}
                    {mounted ? done : 0}/{chap.length}
                    <ChevronDown size={18} className={`transition ${open ? "rotate-180" : ""}`} />
                  </span>
                </button>
                {open && (
                  <div className="p-3 grid grid-cols-1 gap-3 [&>*]:min-w-0">
                    {chap.map((l) => (
                      <LessonCard key={l.id} lesson={l} unlocked={mounted && isUnlocked(lessons, data, l.index, skipped)} progress={mounted ? lessons[l.id] : undefined} isCurrent={mounted && l.index === current} />
                    ))}
                    <div className={`rounded-2xl border-2 border-dashed p-4 flex flex-wrap items-center justify-between gap-3 min-w-0 ${mounted && lessons[chapterKey(meta.level, ci + 1)]?.passed ? "border-jade/50 bg-jade-soft/40" : "border-border"}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <ShieldCheck className={`shrink-0 ${mounted && lessons[chapterKey(meta.level, ci + 1)]?.passed ? "text-jade" : "text-muted"}`} />
                        <div className="min-w-0">
                          <div className="font-bold">Kiểm tra định kỳ · Chặng {ci + 1}</div>
                          <div className="text-xs text-muted">
                            {mounted && lessons[chapterKey(meta.level, ci + 1)]?.passed
                              ? `Đã đạt · cao nhất ${Math.round((lessons[chapterKey(meta.level, ci + 1)]?.best ?? 0) * 100)}%`
                              : "20 câu tổng hợp, đạt ≥ 80% nhận huy hiệu chặng"}
                          </div>
                        </div>
                      </div>
                      <Link href={`/lo-trinh/hsk/${meta.level}/kiem-tra/?chang=${ci + 1}`} className="btn btn-ghost !py-2">Làm bài kiểm tra</Link>
                    </div>
                    <div className="rounded-2xl bg-bg p-3.5 border border-border space-y-2 min-w-0 overflow-hidden" data-testid="chapter-cross-links">
                      <div className="text-xs font-bold uppercase tracking-wider text-primary">
                        Thực hành phản xạ câu cho Chặng {ci + 1} (Giao tiếp & Đọc hiểu)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 [&>*]:min-w-0">
                        {dialoguesForLevel(meta.level, ci, 1).map((d) => (
                          <Link
                            key={d.slug}
                            href={`/giao-tiep/${d.slug}/`}
                            className="rounded-xl border border-border bg-surface hover:border-primary p-2.5 flex items-center gap-2.5 transition text-xs min-w-0 overflow-hidden"
                          >
                            <MessagesSquare size={16} className="text-primary shrink-0" />
                            <span className="min-w-0 flex-1">
                              <b className="block truncate">Giao tiếp: {d.title}</b>
                              <span className="text-muted han-sans truncate block">{d.titleZh}</span>
                            </span>
                          </Link>
                        ))}
                        {readingsForLevel(meta.level, ci, 1).map((r) => (
                          <Link
                            key={r.slug}
                            href={`/doc/${r.slug}/`}
                            className="rounded-xl border border-border bg-surface hover:border-jade p-2.5 flex items-center gap-2.5 transition text-xs min-w-0 overflow-hidden"
                          >
                            <BookOpenText size={16} className="text-jade shrink-0" />
                            <span className="min-w-0 flex-1">
                              <b className="block truncate">Bài đọc: {r.titleVi}</b>
                              <span className="text-muted han-sans truncate block">{r.title}</span>
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

function LessonCard({ lesson, unlocked, progress, isCurrent }: { lesson: Lesson; unlocked: boolean; progress?: LessonProgress; isCurrent: boolean }) {
  const hz = useHz();
  const base = `/lo-trinh/hsk/${lesson.level}`;
  const stars = progress?.stars ?? 0;
  return (
    <div className={`rounded-2xl border p-4 transition ${isCurrent ? "border-primary/50 bg-primary-soft/40 shadow-sm" : "border-border bg-surface"} ${!unlocked ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-extrabold">
            Bài {String(lesson.index).padStart(2, "0")}
            {lesson.title.includes("·") && (
              <span className="font-bold text-primary"> · {lesson.title.replace(/^Bài \d+\s*·\s*/, "")}</span>
            )}
          </span>
          <span className="text-xs text-muted">{lesson.words.length} từ</span>
        </div>
        <div className="flex items-center gap-2">
          {progress?.passed ? (
            <span className="pill bg-jade-soft text-jade">Hoàn thành</span>
          ) : isCurrent ? (
            <span className="pill bg-primary text-on-primary">Đang học</span>
          ) : !unlocked ? (
            <span className="pill bg-bg-soft text-muted"><Lock size={12} /> Khóa</span>
          ) : null}
          <span className="flex">
            {[1, 2, 3].map((i) => <Star key={i} size={15} className={i <= stars ? "text-gold fill-gold" : "text-border"} />)}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {lesson.words.map((w) => (
          <span key={w.id} className="han-sans text-sm px-2 py-0.5 rounded-lg bg-bg border border-border">{hz(w)}</span>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        {unlocked ? (
          <>
            <Link href={`${base}/hoc/?bai=${lesson.index}`} className="btn btn-primary !py-2"><BookOpen size={15} /> 1. Học thẻ</Link>
            <Link href={`${base}/bai-tap/?bai=${lesson.index}`} className={`btn !py-2 ${progress?.learned ? "btn-gold" : "btn-ghost"}`}><Zap size={15} /> 2. Bài tập</Link>
            <Link href={`${base}/bai-tap/?bai=${lesson.index}&mode=nghe`} className="btn btn-ghost !py-2"><Ear size={15} /> Nghe viết</Link>
            <Link
              href={`/cong-cu/luyen-viet/?chu=${encodeURIComponent(lesson.words.map((w) => hz(w)).join(""))}&tu=${encodeURIComponent(lesson.words.map((w) => hz(w)).join(","))}`}
              className="btn btn-ghost !py-2"
            >
              <PenLine size={15} /> Viết chữ
            </Link>
            <Link
              href={`/in/vo-luyen-viet/?chu=${encodeURIComponent(lesson.words.map((w) => hz(w)).join(""))}&tu=${encodeURIComponent(lesson.words.map((w) => hz(w)).join(","))}&ten=${encodeURIComponent(`HSK ${lesson.level} · Bài ${lesson.index}`)}`}
              target="_blank"
              className="btn btn-ghost !py-2"
            >
              <Printer size={15} /> In vở
            </Link>
          </>
        ) : (
          <span className="text-xs text-muted">Hoàn thành bài trước (≥ 80%) hoặc thi vượt cấp để mở khóa.</span>
        )}
      </div>
    </div>
  );
}
