"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Scale, Sparkles, Volume2, CheckCircle2, XCircle, RotateCcw, Search, ArrowRight, Plus, Check, X } from "lucide-react";
import { SYNONYM_GROUPS, WRITTEN_UPGRADES, type SynonymGroup } from "@/lib/synonyms";
import { levelLabel } from "@/lib/levels";
import { speak } from "@/lib/tts";
import { useDisplayZh } from "@/components/common/Tone";
import { useProgress } from "@/store/progress";
import { toTraditional } from "@/lib/trad";
import { Rating } from "@/lib/srs";

export function SynonymExplorer() {
  const dzh = useDisplayZh();
  const [tab, setTab] = useState<"synonyms" | "written" | "quiz">("synonyms");
  const [lvFilter, setLvFilter] = useState<number | "all">("all");
  const [q, setQ] = useState("");
  const [quizIdx, setQuizIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const addXp = useProgress((s) => s.addXp);
  const logAnswer = useProgress((s) => s.logAnswer);
  const addToReview = useProgress((s) => s.addToReview);
  const reviewCard = useProgress((s) => s.reviewCard);
  const cards = useProgress((s) => s.cards);

  const filteredGroups = useMemo(() => {
    const clean = q.trim().toLowerCase();
    return SYNONYM_GROUPS.filter((g) => {
      if (lvFilter !== "all" && g.level !== lvFilter) return false;
      if (!clean) return true;
      const hay = `${g.title} ${toTraditional(g.title)} ${g.coreRuleVi} ${g.words.map((w) => `${w.hz} ${toTraditional(w.hz)} ${w.py} ${w.nuanceVi}`).join(" ")}`.toLowerCase();
      return hay.includes(clean);
    });
  }, [lvFilter, q]);

  const filteredUpgrades = useMemo(() => {
    const clean = q.trim().toLowerCase();
    return WRITTEN_UPGRADES.filter((u) => {
      if (lvFilter !== "all" && u.level !== lvFilter) return false;
      if (!clean) return true;
      const hay = `${u.oral} ${u.written} ${toTraditional(u.written)} ${u.meaningVi}`.toLowerCase();
      return hay.includes(clean);
    });
  }, [lvFilter, q]);

  const quizPool = filteredGroups.length ? filteredGroups : SYNONYM_GROUPS;
  const curGroup: SynonymGroup = quizPool[quizIdx % quizPool.length];

  const handlePick = (opt: string) => {
    if (picked !== null) return;
    setPicked(opt);
    const ok = opt === curGroup.quiz.answer;
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1 }));
    logAnswer(ok);
    if (ok) {
      addXp(3);
      useProgress.getState().logActivity("synonym");
    } else {
      const targetWord = curGroup.words.find((w) => w.hz === curGroup.quiz.answer);
      if (targetWord) {
        const id = `s:${targetWord.hz}|${targetWord.py}`;
        addToReview(id, { id, hz: targetWord.hz, tr: toTraditional(targetWord.hz), py: targetWord.py, vi: targetWord.nuanceVi });
        reviewCard(id, Rating.Again);
      }
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 pb-12 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase flex items-center gap-1.5">
          <Scale size={14} /> Chinh phục Sắc thái Từ vựng HSK 3–9
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Phân biệt Từ đồng nghĩa & Văn viết</h1>
        <p className="text-muted mt-2 max-w-3xl">
          Giải quyết dứt điểm điểm nghẽn lớn nhất từ HSK 3 lên HSK 9: phân biệt các cặp <b>近义词</b> dịch giống hệt nhau sang tiếng Việt (như <i>适合 vs 合适</i>, <i>截止 vs 截至</i>, <i>遏制 vs 抑制</i>) và bảng nâng cấp <b>Khẩu ngữ → Văn viết (书面语)</b> cho bài luận điểm cao.
        </p>
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 rounded-2xl bg-surface border border-border gap-1">
          {([
            ["synonyms", `⚖️ Từ gần nghĩa (${SYNONYM_GROUPS.length})`],
            ["written", `✍️ Khẩu ngữ → Văn viết (${WRITTEN_UPGRADES.length})`],
            ["quiz", "🎯 Luyện điền cặp từ"],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => { setTab(k); setQ(""); setPicked(null); }}
              data-testid={`syn-tab-${k}`}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${tab === k ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", 3, 4, 5, 6, 7] as const).map((lv) => (
            <button
              key={String(lv)}
              type="button"
              onClick={() => { setLvFilter(lv); setQuizIdx(0); setPicked(null); }}
              className={`pill !px-3 !py-1.5 text-xs ${lvFilter === lv ? "bg-primary text-on-primary" : "bg-bg-soft text-muted hover:text-ink"}`}
            >
              {lv === "all" ? "Tất cả" : levelLabel(lv)}
            </button>
          ))}
        </div>
      </div>

      {tab !== "quiz" && (
        <div className="relative">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Tìm cặp từ đồng nghĩa hoặc văn viết"
            placeholder="Tìm nhanh: 适合, 截至, 遏制, 至关重要, phù hợp, ngăn chặn…"
            className="w-full rounded-2xl border border-border bg-surface pl-10 pr-10 py-3 text-sm outline-none focus:border-primary han-sans"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-bg-soft grid place-items-center text-muted"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* TAB 1: DANH SÁCH CẶP TỪ ĐỒNG NGHĨA */}
      {tab === "synonyms" && (
        <div className="space-y-4" data-testid="synonym-list">
          {filteredGroups.map((g) => (
            <article key={g.id} id={g.id} className="card p-5 md:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl md:text-2xl font-extrabold han-sans">{dzh(g.title)}</h2>
                <span className="pill bg-primary text-on-primary">{levelLabel(g.level)}</span>
              </div>

              <div className="rounded-xl bg-gold-soft/70 border border-gold/40 p-3.5 text-sm">
                <b className="text-primary">💡 Quy tắc cốt tử:</b> <span className="han-sans">{dzh(g.coreRuleVi)}</span>
              </div>

              <div className={`grid gap-3 ${g.words.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
                {g.words.map((w) => {
                  const id = `s:${w.hz}|${w.py}`;
                  const isSaved = !!cards[id];
                  return (
                    <div key={w.hz} className="rounded-2xl bg-bg border border-border p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <span className="han text-2xl font-bold text-primary">{dzh(w.hz)}</span>
                            <span className="text-sm font-semibold text-muted">{w.py}</span>
                          </div>
                          <span className="pill bg-bg-soft text-muted !text-[11px] mt-1">{w.pos}</span>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" aria-label={`Nghe ${w.hz}`} onClick={() => speak(w.hz)} className="p-1.5 rounded-lg hover:bg-bg-soft text-primary">
                            <Volume2 size={15} />
                          </button>
                          <button
                            type="button"
                            disabled={isSaved}
                            aria-label={`Lưu ${w.hz} vào ôn tập`}
                            onClick={() => addToReview(id, { id, hz: w.hz, tr: toTraditional(w.hz), py: w.py, vi: w.nuanceVi })}
                            className="p-1.5 rounded-lg hover:bg-bg-soft text-jade disabled:opacity-50"
                          >
                            {isSaved ? <Check size={15} /> : <Plus size={15} />}
                          </button>
                        </div>
                      </div>
                      <p className="text-sm">{w.nuanceVi}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {w.collocations.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => speak(col)}
                            className="px-2 py-0.5 rounded-lg bg-surface border border-border text-xs han-sans hover:border-primary"
                          >
                            {dzh(col)}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5 text-sm">
                <div className="rounded-xl bg-jade-soft/50 border border-jade/30 p-3 flex items-start gap-2">
                  <CheckCircle2 size={16} className="text-jade shrink-0 mt-0.5" />
                  <span className="han-sans">{dzh(g.compare.right)}</span>
                </div>
                <div className="rounded-xl bg-danger-soft/50 border border-danger/30 p-3 flex items-start gap-2">
                  <XCircle size={16} className="text-danger shrink-0 mt-0.5" />
                  <div>
                    <div className="han-sans line-through opacity-80">{dzh(g.compare.wrong)}</div>
                    <div className="text-xs text-muted mt-0.5">{g.compare.noteVi}</div>
                  </div>
                </div>
              </div>
            </article>
          ))}
          {!filteredGroups.length && <div className="card p-6 text-center text-muted">Không tìm thấy cặp từ phù hợp.</div>}
        </div>
      )}

      {/* TAB 2: KHẨU NGỮ -> VĂN VIẾT (书面语) */}
      {tab === "written" && (
        <div className="grid md:grid-cols-2 gap-3" data-testid="written-upgrades">
          {filteredUpgrades.map((u) => (
            <div key={u.written} className="card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="pill bg-gold-soft text-ink !text-[11px]">{levelLabel(u.level)}</span>
                <span className="text-xs text-muted">{u.meaningVi}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-xl bg-bg-soft text-muted han-sans text-sm line-through">{dzh(u.oral)}</span>
                <ArrowRight size={15} className="text-primary shrink-0" />
                <button type="button" onClick={() => speak(u.written.split("/")[0].trim())} className="px-3 py-1 rounded-xl bg-primary-soft text-primary font-bold han-sans text-base inline-flex items-center gap-1.5">
                  {dzh(u.written)} <Volume2 size={14} />
                </button>
                <span className="text-xs text-muted">{u.writtenPy}</span>
              </div>
              <div className="rounded-xl bg-bg p-3 text-xs space-y-1">
                <button type="button" onClick={() => speak(u.exampleZh)} className="text-left han-sans text-sm font-medium hover:text-primary inline-flex items-start gap-1.5">
                  <Volume2 size={13} className="text-primary shrink-0 mt-1" />
                  <span>{dzh(u.exampleZh)}</span>
                </button>
                <div className="text-muted">{u.exampleVi}</div>
              </div>
            </div>
          ))}
          {!filteredUpgrades.length && (
            <div className="card p-6 text-center text-muted md:col-span-2 space-y-2">
              <div>Không tìm thấy cặp Khẩu ngữ → Văn viết phù hợp với bộ lọc hiện tại.</div>
              <button type="button" onClick={() => { setQ(""); setLvFilter("all"); }} className="btn btn-ghost text-xs">
                Xóa bộ lọc
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LUYỆN ĐIỀN CẶP TỪ NGỮ CẢNH */}
      {tab === "quiz" && (
        <section className="card p-6 md:p-8 space-y-5" data-testid="synonym-quiz">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="pill bg-primary text-on-primary">{levelLabel(curGroup.level)} · {dzh(curGroup.title)}</span>
            <span className="font-bold tabular-nums">
              Câu {(quizIdx % quizPool.length) + 1}/{quizPool.length} · Đúng {score.right}/{score.total}
            </span>
          </div>

          <div className="rounded-2xl bg-bg border border-border p-5 text-center space-y-2">
            <div className="han-sans text-2xl md:text-3xl font-bold leading-relaxed">{dzh(curGroup.quiz.sentence)}</div>
            <div className="text-xs text-muted">Chọn từ chính xác nhất về từ loại, sắc thái và kết hợp từ (collocation)</div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            {curGroup.quiz.options.map((opt) => {
              const isRight = opt === curGroup.quiz.answer;
              const isPicked = picked === opt;
              const cls =
                picked === null
                  ? "border-border bg-surface hover:border-primary"
                  : isRight
                    ? "border-jade bg-jade-soft font-bold"
                    : isPicked
                      ? "border-danger bg-danger-soft"
                      : "border-border bg-surface opacity-50";
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handlePick(opt)}
                  className={`rounded-2xl border-2 px-5 py-4 han text-2xl font-bold transition ${cls}`}
                >
                  {dzh(opt)}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className={`rounded-2xl p-4 text-sm space-y-1 animate-pop ${picked === curGroup.quiz.answer ? "bg-jade-soft/60 border border-jade/40" : "bg-danger-soft/60 border border-danger/40"}`}>
              <div className="font-bold flex items-center gap-1.5">
                {picked === curGroup.quiz.answer ? <CheckCircle2 size={16} className="text-jade" /> : <XCircle size={16} className="text-danger" />}
                {picked === curGroup.quiz.answer ? "Chính xác! (+3 XP)" : `Đáp án đúng: ${dzh(curGroup.quiz.answer)} (đã đưa vào Ôn tập FSRS)`}
              </div>
              <p className="han-sans text-ink/90">{dzh(curGroup.quiz.explainVi)}</p>
              <p className="text-xs text-muted pt-1">Quy tắc: {dzh(curGroup.coreRuleVi)}</p>
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button type="button" onClick={() => { setQuizIdx(0); setPicked(null); setScore({ right: 0, total: 0 }); }} className="btn btn-ghost text-xs">
              <RotateCcw size={14} /> Làm lại
            </button>
            <button type="button" onClick={() => { setQuizIdx((i) => i + 1); setPicked(null); }} className="btn btn-primary">
              Câu tiếp theo <ArrowRight size={15} />
            </button>
          </div>
        </section>
      )}

      <div className="card p-5 flex flex-wrap items-center justify-between gap-3 bg-primary-soft/30 border-primary/20">
        <div className="text-sm">
          <b>Muốn ứng dụng ngay các cụm Văn viết (书面语) vào thực chiến?</b>
          <div className="text-xs text-muted">Chuyển sang Xưởng Viết Luận & Biên–Phiên Dịch HSK 5–9 để AI chấm điểm sắc thái văn phong.</div>
        </div>
        <Link href="/cong-cu/tro-ly-ai/" className="btn btn-primary shrink-0">
          <Sparkles size={15} /> Mở Xưởng Viết & Dịch AI
        </Link>
      </div>
    </div>
  );
}
