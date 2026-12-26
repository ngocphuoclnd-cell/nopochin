"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Volume2, PenLine, Printer, Sparkles, Check, X, ArrowRight } from "lucide-react";
import { loadChars } from "@/lib/data";
import { speak } from "@/lib/tts";
import { buildRadicalQuestion, charsForRadical, RADICAL_GROUPS, RADICALS, type RadicalGroup, type RadicalItem, type RadicalQuestion } from "@/lib/radicals";
import { useProgress } from "@/store/progress";
import type { CharInfo } from "@/lib/types";

export function RadicalExplorer() {
  const [tab, setTab] = useState<"browse" | "quiz">("browse");
  const [group, setGroup] = useState<RadicalGroup | "all">("all");
  const [strokeBucket, setStrokeBucket] = useState<"all" | "2" | "3" | "4" | "5+">("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<RadicalItem>(RADICALS[0]);
  const [chars, setChars] = useState<Record<string, CharInfo>>({});

  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const logAnswer = useProgress((s) => s.logAnswer);

  const [question, setQuestion] = useState<RadicalQuestion>(() => buildRadicalQuestion());
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState({ ok: 0, total: 0 });

  useEffect(() => {
    loadChars().then(setChars).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return RADICALS.filter((r) => {
      if (group !== "all" && r.group !== group) return false;
      if (strokeBucket === "2" && r.strokes > 2) return false;
      if (strokeBucket === "3" && r.strokes !== 3) return false;
      if (strokeBucket === "4" && r.strokes !== 4) return false;
      if (strokeBucket === "5+" && r.strokes < 5) return false;
      if (!query) return true;
      return (
        r.glyph.includes(query) ||
        (r.variant?.includes(query) ?? false) ||
        r.hv.toLowerCase().includes(query) ||
        r.viName.toLowerCase().includes(query) ||
        r.meaning.toLowerCase().includes(query) ||
        r.examples.some((c) => c.includes(query))
      );
    });
  }, [group, strokeBucket, q]);

  const activeRadical = filtered.some((r) => r.id === sel.id) ? sel : (filtered[0] ?? sel);
  const matchedChars = useMemo(() => charsForRadical(activeRadical, chars), [activeRadical, chars]);

  const chooseAnswer = (optId: string) => {
    if (picked) return;
    setPicked(optId);
    const ok = optId === question.answerId;
    logAnswer(ok);
    logActivity("pron", 1);
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), total: s.total + 1 }));
    if (ok) {
      setStreak((n) => n + 1);
      addXp(2);
    } else {
      setStreak(0);
    }
  };

  const nextQuestion = () => {
    setPicked(null);
    setQuestion(buildRadicalQuestion());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab("browse")}
            className={`pill !px-4 !py-2 text-sm ${tab === "browse" ? "bg-primary text-on-primary" : "bg-bg-soft"}`}
          >
            Tra cứu 60 bộ thủ cốt lõi
          </button>
          <button
            onClick={() => setTab("quiz")}
            className={`pill !px-4 !py-2 text-sm ${tab === "quiz" ? "bg-primary text-on-primary" : "bg-bg-soft"}`}
          >
            <Sparkles size={14} /> Trắc nghiệm chiết tự
          </button>
        </div>
        {tab === "quiz" && (
          <div className="flex gap-2 text-xs font-bold">
            <span className="pill bg-gold-soft">Đúng liên tiếp: {streak}</span>
            <span className="pill bg-jade-soft text-jade">
              {score.ok}/{score.total} câu
            </span>
          </div>
        )}
      </div>

      {tab === "browse" ? (
        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={18} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm bộ thủ: thủy, nước, 氵, ngôn, tâm, ăn uống…"
                className="w-full rounded-2xl border border-border bg-surface pl-10 pr-4 py-2.5 text-sm outline-none focus:border-primary han-sans"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setGroup("all")}
                className={`pill shrink-0 !px-3 !py-1.5 ${group === "all" ? "bg-primary text-on-primary" : "bg-bg-soft"}`}
              >
                Tất cả ({RADICALS.length})
              </button>
              {RADICAL_GROUPS.map((g) => (
                <button
                  key={g}
                  onClick={() => setGroup(g)}
                  className={`pill shrink-0 !px-3 !py-1.5 ${group === g ? "bg-primary text-on-primary" : "bg-bg-soft"}`}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted mr-1">Số nét:</span>
              {([
                ["all", "Mọi số nét"],
                ["2", "2 nét"],
                ["3", "3 nét"],
                ["4", "4 nét"],
                ["5+", "5+ nét"],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStrokeBucket(key)}
                  className={`pill shrink-0 !px-2.5 !py-1 text-xs ${strokeBucket === key ? "bg-gold text-[#2a211c]" : "bg-bg-soft"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="card p-6 text-sm text-muted flex flex-wrap items-center justify-between gap-2">
              <span>Không tìm thấy bộ thủ khớp bộ lọc hiện tại{q ? ` (“${q}”)` : ""}.</span>
              <button
                type="button"
                onClick={() => { setQ(""); setGroup("all"); setStrokeBucket("all"); }}
                className="btn btn-ghost !py-1.5 !px-3 text-xs"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className="grid lg:grid-cols-[1.15fr_1fr] gap-5 items-start">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filtered.map((r) => {
                  const active = r.id === activeRadical.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => setSel(r)}
                      className={`rounded-2xl border-2 p-3 text-left transition min-w-0 ${active ? "border-primary bg-primary-soft/60 shadow-sm" : "border-border bg-surface hover:border-primary/40"}`}
                    >
                      <div className="flex items-baseline justify-between gap-1.5 min-w-0">
                        <span className="han text-3xl font-bold text-ink whitespace-nowrap truncate">
                          {r.glyph}
                          {r.variant && (
                            <span className={`text-primary ml-1 ${r.variant.length > 2 ? "text-base" : "text-xl"}`}>
                              ({r.variant})
                            </span>
                          )}
                        </span>
                        <span className="pill bg-gold-soft uppercase !text-[10px] shrink-0">{r.hv}</span>
                      </div>
                      <div className="font-bold text-sm mt-1 truncate">{r.viName}</div>
                      <div className="text-xs text-muted truncate">{r.strokes} nét · {r.meaning}</div>
                    </button>
                  );
                })}
              </div>

              <div className="card p-5 md:sticky md:top-20 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-primary">{activeRadical.group}</div>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="han text-5xl font-bold">{activeRadical.glyph}</span>
                      {activeRadical.variant && (
                        <span className="han text-3xl font-bold text-primary">→ {activeRadical.variant}</span>
                      )}
                    </div>
                    <div className="text-lg font-extrabold mt-1">
                      {activeRadical.viName} · <span className="text-primary uppercase">{activeRadical.hv}</span>
                    </div>
                    <div className="text-sm text-muted">Nghĩa gốc: <b className="text-ink">{activeRadical.meaning}</b></div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => speak(activeRadical.examples[0] ?? activeRadical.glyph)}
                      className="btn btn-ghost !p-2"
                      title="Nghe chữ mẫu"
                      aria-label="Nghe chữ mẫu"
                    >
                      <Volume2 size={16} />
                    </button>
                    <Link
                      href={`/in/vo-luyen-viet/?chu=${encodeURIComponent(activeRadical.examples.join(""))}&ten=${encodeURIComponent(activeRadical.viName)}`}
                      target="_blank"
                      className="btn btn-ghost !p-2"
                      title="In vở luyện viết các chữ thuộc bộ này"
                      aria-label="In vở luyện viết"
                    >
                      <Printer size={16} />
                    </Link>
                  </div>
                </div>

                <div className="rounded-2xl bg-gold-soft/70 p-3.5 text-sm leading-relaxed">
                  <b>Mẹo ghi nhớ:</b> {activeRadical.tip}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted">
                      Chữ HSK mang bộ này ({matchedChars.length || activeRadical.examples.length} chữ)
                    </span>
                    <Link
                      href={`/cong-cu/luyen-viet/?chu=${encodeURIComponent((matchedChars.length ? matchedChars.slice(0, 12).map((x) => x.ch) : activeRadical.examples).join(""))}`}
                      className="text-xs font-bold text-primary inline-flex items-center gap-1"
                    >
                      <PenLine size={12} /> Luyện viết bộ này
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                    {(matchedChars.length ? matchedChars.slice(0, 30) : activeRadical.examples.map((ch) => ({ ch, info: chars[ch] ?? {} }))).map(({ ch, info }) => (
                      <button
                        key={ch}
                        onClick={() => speak(ch)}
                        className="rounded-xl border border-border bg-bg p-2.5 text-left hover:border-primary transition flex items-center gap-2.5"
                      >
                        <span className="han text-2xl font-bold shrink-0">{ch}</span>
                        <span className="min-w-0 flex-1">
                          {info.hv && <span className="block text-[11px] font-bold uppercase text-primary truncate">{info.hv}</span>}
                          <span className="block text-[11px] text-muted truncate">{info.nv ?? info.def ?? ""}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card p-6 md:p-8 max-w-2xl mx-auto space-y-5">
          <div className="text-center space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-muted">
              {question.mode === "meaning" ? "Nhìn bộ thủ → chọn nghĩa gốc" : "Nhìn chữ Hán → nhận diện bộ thủ"}
            </div>
            <div className="han text-6xl font-bold py-2">{question.prompt}</div>
            {question.subPrompt && <div className="text-sm text-muted font-medium">{question.subPrompt}</div>}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {question.options.map((opt, idx) => {
              const isAns = opt.id === question.answerId;
              const isSel = picked === opt.id;
              const cls = !picked
                ? "border-border hover:border-primary"
                : isAns
                  ? "border-jade bg-jade-soft/60"
                  : isSel
                    ? "border-danger bg-danger-soft/60"
                    : "border-border opacity-60";
              return (
                <button
                  key={opt.id}
                  onClick={() => chooseAnswer(opt.id)}
                  className={`rounded-2xl border-2 px-4 py-3 text-left transition flex items-center gap-3 ${cls}`}
                >
                  <span className="kbd shrink-0">{String.fromCharCode(65 + idx)}</span>
                  <span className="text-sm font-semibold han-sans flex-1">{opt.label}</span>
                  {picked && isAns && <Check size={16} className="text-jade shrink-0" />}
                  {picked && isSel && !isAns && <X size={16} className="text-danger shrink-0" />}
                </button>
              );
            })}
          </div>

          {picked && (
            <div className="rounded-2xl bg-bg p-4 border border-border space-y-2 animate-pop">
              <div className="font-bold text-sm">
                <span className="han text-xl mr-1.5">{question.radical.glyph}{question.radical.variant ? ` (${question.radical.variant})` : ""}</span>
                {question.radical.viName} · âm Hán Việt <span className="uppercase text-primary">{question.radical.hv}</span>: {question.radical.meaning}
              </div>
              <div className="text-xs text-muted">{question.radical.tip}</div>
              <div className="pt-1 flex justify-end">
                <button onClick={nextQuestion} className="btn btn-primary !py-2">
                  Câu tiếp theo <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
