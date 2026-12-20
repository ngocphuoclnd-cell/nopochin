"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Volume2, Mic, Plus, Check, Play, Pause, Languages, Target, Lightbulb, MessageSquareQuote, Users, ClipboardCheck, Eye, EyeOff, Search, X } from "lucide-react";
import { pinyin } from "pinyin-pro";
import { speak, stopSpeaking } from "@/lib/tts";
import { levelLabel } from "@/lib/levels";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { TokenView, groupTokens, type Token } from "@/components/reader/Reader";
import { useDisplayZh } from "@/components/common/Tone";
import { RolePlay } from "./RolePlay";
import { QuizRunner, type QuizResult } from "@/components/quiz/QuizRunner";
import { orderQuestion, type Question } from "@/lib/quiz";
import type { Word } from "@/lib/types";

interface Sent { zh: string; vi: string; py: string; note?: string; tokens: Token[] }
interface Line extends Sent { role: number }
export interface DialogueDoc {
  slug: string; order: number; level: number; title: string; titleZh: string; summary: string; goals: string[];
  phrases: Sent[];
  dialogue: { context?: string; roles: string[]; lines: Line[] };
  culture?: string;
  quiz: { q: string; options: string[]; answer: number; explain: string }[];
  order_tasks: { zh: string; vi?: string; tokens: string[] }[];
}

type Tab = "mau-cau" | "hoi-thoai" | "nhap-vai" | "bai-tap";
const TABS: [Tab, string, typeof Target][] = [["mau-cau", "1. Mẫu câu", MessageSquareQuote], ["hoi-thoai", "2. Hội thoại", Languages], ["nhap-vai", "3. Nhập vai", Users], ["bai-tap", "4. Bài tập", ClipboardCheck]];

function Tokens({
  tokens,
  showPy,
  activeToken,
  onPickToken,
}: {
  tokens: Token[];
  showPy: boolean;
  activeToken?: Token | null;
  onPickToken?: (tk: Token) => void;
}) {
  const toneColors = useProgress((s) => s.settings.toneColors);
  return (
    <span className={showPy ? "leading-[2.4]" : ""}>
      {groupTokens(tokens).map((g) => (
        <span key={g[0].i} className="whitespace-nowrap">
          {g.map(({ tk, i }) => (
            <TokenView
              key={i}
              tk={tk}
              showPy={showPy}
              toneColors={toneColors}
              active={!!activeToken && activeToken === tk}
              onClick={() => {
                speak(tk.t);
                if (tk.py) onPickToken?.(tk);
              }}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

export function DialogueLesson({ doc, total = 24, next }: { doc: DialogueDoc; total?: number; next?: { slug: string; title: string } }) {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const [tab, setTab] = useState<Tab>("mau-cau");
  const settings = useProgress((s) => s.settings);
  const setSettings = useProgress((s) => s.setSettings);
  const showPy = mounted && settings.showPinyin;
  const cards = useProgress((s) => s.cards);
  const addToReview = useProgress((s) => s.addToReview);
  const [showVi, setShowVi] = useState(true);
  const [playing, setPlaying] = useState<number | null>(null);
  const [selToken, setSelToken] = useState<Token | null>(null);
  const stopRef = useRef(false);

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    if (!selToken) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelToken(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selToken]);

  const playAll = async () => {
    stopRef.current = false;
    for (let k = 0; k < doc.dialogue.lines.length; k++) {
      if (stopRef.current) break;
      setPlaying(k);
      await speak(doc.dialogue.lines[k].zh);
    }
    setPlaying(null);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-10 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/giao-tiep" className="btn btn-ghost !py-1.5 !px-3 text-xs"><ArrowLeft size={14} /> Tất cả tình huống</Link>
        <button onClick={() => setSettings({ showPinyin: !settings.showPinyin })} className={`btn !py-1.5 !px-3 text-xs ${showPy ? "btn-primary" : "btn-ghost"}`}>
          {showPy ? <Eye size={14} /> : <EyeOff size={14} />} Pinyin
        </button>
      </div>

      <div>
        <div className="flex gap-2 text-xs">
          <span className="pill bg-primary text-on-primary">{levelLabel(doc.level)}</span>
          <span className="pill bg-bg-soft text-muted">Tình huống {doc.order}/{total}</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-3">{doc.title}</h1>
        <div className="han text-xl text-muted">{dzh(doc.titleZh)}</div>
      </div>

      <section className="rounded-2xl bg-gold-soft border border-gold/40 p-4 flex gap-3">
        <Target className="text-primary shrink-0" size={20} />
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-primary">Sau bài này bạn sẽ</div>
          <ul className="mt-1 text-sm list-disc list-inside han-sans">{doc.goals.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      </section>

      <div className="grid grid-cols-2 sm:flex gap-1 p-1 rounded-2xl bg-surface border border-border sticky top-[4.25rem] z-30">
        {TABS.map(([k, l, I]) => (
          <button key={k} onClick={() => { stopRef.current = true; stopSpeaking(); setPlaying(null); setSelToken(null); setTab(k); }} className={`sm:flex-1 whitespace-nowrap px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition ${tab === k ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}>
            <I size={15} /> {l}
          </button>
        ))}
      </div>

      {tab === "mau-cau" && (
        <section className="space-y-3">
          {doc.phrases.map((p, k) => {
            const id = `s:${p.zh}|${p.py}`;
            const saved = !!cards[id];
            return (
              <div key={k} className="card p-4">
                <div className="han-sans text-2xl"><Tokens tokens={p.tokens} showPy={showPy} activeToken={selToken} onPickToken={setSelToken} /></div>
                <div className="text-[15px] mt-1">{p.vi}</div>
                {p.note && <div className="text-xs text-muted mt-1">💡 <span className="han-sans">{p.note}</span></div>}
                <div className="flex flex-wrap gap-2 mt-3 text-xs">
                  <button onClick={() => speak(p.zh)} className="btn btn-ghost !py-1 !px-2.5"><Volume2 size={13} /> Nghe</button>
                  <button onClick={() => speak(p.zh, { rate: 0.6 })} className="btn btn-ghost !py-1 !px-2.5">🐢 Chậm</button>
                  <Link href={`/cong-cu/shadowing/?text=${encodeURIComponent(p.zh)}&vi=${encodeURIComponent(p.vi)}`} className="btn btn-ghost !py-1 !px-2.5"><Mic size={13} /> Nói theo</Link>
                  <button
                    disabled={saved}
                    onClick={() => addToReview(id, { id, hz: p.zh, tr: dzh(p.zh) !== p.zh ? dzh(p.zh) : undefined, py: p.py, vi: p.vi })}
                    className={`btn !py-1 !px-2.5 ${saved ? "bg-jade-soft text-jade border border-jade/40 !opacity-100" : "btn-ghost"}`}
                  >
                    {saved ? <Check size={13} /> : <Plus size={13} />} {saved ? "Đã lưu ôn tập" : "Lưu ôn tập"}
                  </button>
                </div>
              </div>
            );
          })}
          <button onClick={() => setTab("hoi-thoai")} className="btn btn-primary w-full">Sang hội thoại <ArrowRight size={16} /></button>
        </section>
      )}

      {tab === "hoi-thoai" && (
        <section className="space-y-4">
          {doc.dialogue.context && <div className="text-sm text-muted italic">{doc.dialogue.context}</div>}
          <div className="flex gap-2">
            {playing === null ? <button onClick={playAll} className="btn btn-gold !py-2"><Play size={16} /> Nghe cả hội thoại</button>
              : <button onClick={() => { stopRef.current = true; stopSpeaking(); setPlaying(null); }} className="btn btn-gold !py-2"><Pause size={16} /> Dừng</button>}
            <button onClick={() => setShowVi((v) => !v)} className={`btn !py-2 ${showVi ? "btn-primary" : "btn-ghost"}`}><Languages size={16} /> Dịch</button>
          </div>
          <div className="space-y-3">
            {doc.dialogue.lines.map((l, k) => (
              <div key={k} className={`flex ${l.role === 1 ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 border transition ${playing === k ? "border-gold bg-gold-soft" : l.role === 1 ? "bg-primary-soft/60 border-primary/20" : "bg-surface border-border"}`}>
                  <div className="text-[11px] font-bold text-muted mb-0.5">{doc.dialogue.roles[l.role]}</div>
                  <div className="han-sans text-xl"><Tokens tokens={l.tokens} showPy={showPy} activeToken={selToken} onPickToken={setSelToken} /></div>
                  {showVi && <div className="text-sm text-muted mt-0.5">{l.vi}</div>}
                  <button onClick={() => speak(l.zh)} className="text-xs text-primary mt-1 inline-flex items-center gap-1"><Volume2 size={12} /> Nghe</button>
                </div>
              </div>
            ))}
          </div>
          {doc.culture && (
            <div className="card p-4 flex gap-3">
              <Lightbulb className="text-gold shrink-0" size={20} />
              <div><div className="text-xs font-bold uppercase tracking-wider text-muted">Văn hóa & cách nói tự nhiên</div><p className="text-sm mt-1 han-sans">{doc.culture}</p></div>
            </div>
          )}
          <button onClick={() => setTab("nhap-vai")} className="btn btn-primary w-full">Sang nhập vai <ArrowRight size={16} /></button>
        </section>
      )}

      {tab === "nhap-vai" && (
        <section className="space-y-4">
          <RolePlay roles={doc.dialogue.roles} lines={doc.dialogue.lines} />
          <button onClick={() => setTab("bai-tap")} className="btn btn-primary w-full">Sang bài tập <ArrowRight size={16} /></button>
        </section>
      )}

      {tab === "bai-tap" && <Exercises doc={doc} next={next} />}

      {selToken && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 z-50 px-3 animate-pop">
          <div className="mx-auto max-w-md card shadow-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="han text-4xl font-bold">{dzh(selToken.t)}</span>
                  <span className="text-lg">{selToken.py}</span>
                </div>
                <div className="flex gap-2 mt-1">
                  {selToken.lv && <span className="pill bg-primary text-on-primary">{levelLabel(selToken.lv)}</span>}
                  {selToken.hv && <span className="pill bg-gold-soft uppercase">{selToken.hv}</span>}
                </div>
              </div>
              <button onClick={() => setSelToken(null)} aria-label="Đóng chú giải từ"><X size={18} /></button>
            </div>
            <div className="text-sm mt-2">{selToken.vi ?? "—"}</div>
            {(() => {
              const tkId = `s:${selToken.t}|${selToken.py ?? ""}`;
              const tkSaved = !!cards[tkId];
              return (
                <div className="flex flex-wrap gap-2 mt-3">
                  <button onClick={() => speak(selToken.t)} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Volume2 size={14} /> Nghe</button>
                  <button
                    disabled={tkSaved}
                    onClick={() => addToReview(tkId, { id: tkId, hz: selToken.t, tr: dzh(selToken.t) !== selToken.t ? dzh(selToken.t) : undefined, py: selToken.py ?? "", vi: selToken.vi ?? "", hv: selToken.hv })}
                    className={`btn !py-1.5 !px-3 text-xs ${tkSaved ? "bg-jade-soft text-jade border border-jade/40 !opacity-100" : "btn-ghost"}`}
                  >
                    {tkSaved ? <Check size={14} /> : <Plus size={14} />} {tkSaved ? "Đã lưu" : "Ôn tập"}
                  </button>
                  <Link href={`/cong-cu/tu-dien/?q=${encodeURIComponent(selToken.t)}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Search size={14} /> Từ điển</Link>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function extractHan(text: string): string {
  return (text.match(/[\p{Script=Han}，。！？、]+/gu) ?? []).join(" ").trim();
}

function inlinePinyinLine(text: string): string {
  const segs = text.match(/\p{Script=Han}+/gu);
  if (!segs?.length) return "";
  return segs.map((s) => pinyin(s)).join(" · ");
}

function Exercises({ doc, next }: { doc: DialogueDoc; next?: { slug: string; title: string } }) {
  const [answers, setAnswers] = useState<(number | null)[]>(doc.quiz.map(() => null));
  const [orderResult, setOrderResult] = useState<QuizResult | null>(null);
  const [round, setRound] = useState(0);
  const showPinyin = useProgress((s) => s.settings.showPinyin);
  const recordQuiz = useProgress((s) => s.recordQuiz);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const wasDone = useProgress((s) => !!s.lessons[`d:${doc.slug}`]?.passed);
  const [finished, setFinished] = useState<null | { score: number }>(null);

  const questions: Question[] = useMemo(() => doc.order_tasks.map((t, k) => {
    const pseudo: Word = { id: `${doc.slug}-o${k}`, hz: t.zh, py: "", pn: "", vi: [], en: [], lv: doc.level };
    const meaning = t.vi || ([...doc.phrases, ...doc.dialogue.lines].find((s) => s.zh.replace(/[，。！？、\s]/g, "") === t.zh)?.vi ?? "");
    return orderQuestion(pseudo.id + "-" + round, pseudo, t.tokens, meaning);
  }), [doc, round]);

  const mcDone = answers.every((a) => a !== null);
  const mcCorrect = answers.filter((a, k) => a === doc.quiz[k].answer).length;

  const onOrderDone = (r: QuizResult) => {
    setOrderResult(r);
    const total = doc.quiz.length + r.total;
    const score = (mcCorrect + r.correct) / total;
    recordQuiz(`d:${doc.slug}`, score);
    if (!wasDone && score >= 0.8) { addXp(20); logActivity("read"); }
    setFinished({ score });
  };

  return (
    <section className="space-y-5">
      <div className="card p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-muted">Phần 1 · Trắc nghiệm</div>
        <div className="mt-3 space-y-5">
          {doc.quiz.map((q, qi) => {
            const qHan = extractHan(q.q);
            const qPy = showPinyin ? inlinePinyinLine(q.q) : "";
            return (
              <div key={qi}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold han-sans">{qi + 1}. {q.q}</div>
                    {qPy && <div className="text-xs text-muted mt-0.5">{qPy}</div>}
                  </div>
                  {qHan && (
                    <button
                      type="button"
                      onClick={() => speak(qHan)}
                      aria-label="Nghe câu hỏi"
                      className="p-1.5 rounded-lg text-primary hover:bg-primary-soft shrink-0"
                    >
                      <Volume2 size={15} />
                    </button>
                  )}
                </div>
                <div className="grid gap-2 mt-2">
                  {q.options.map((o, oi) => {
                    const a = answers[qi];
                    const cls = a === null ? "border-border hover:border-primary" : oi === q.answer ? "border-jade bg-jade-soft" : oi === a ? "border-danger bg-danger-soft" : "border-border opacity-60";
                    const oHan = extractHan(o);
                    const oPy = showPinyin ? inlinePinyinLine(o) : "";
                    return (
                      <div key={oi} className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (a === null) {
                              setAnswers((as) => as.map((x, k) => (k === qi ? oi : x)));
                              if (oHan) speak(oHan);
                            }
                          }}
                          className={`flex-1 min-w-0 text-left rounded-xl border-2 px-3 py-2 han-sans transition ${cls}`}
                        >
                          <span className="block">{o}</span>
                          {oPy && <span className="block text-xs text-muted font-normal mt-0.5">{oPy}</span>}
                        </button>
                        {oHan && (
                          <button
                            type="button"
                            aria-label={`Nghe ${oHan}`}
                            onClick={() => speak(oHan)}
                            className="p-2 rounded-xl border border-border bg-surface text-muted hover:text-primary hover:border-primary shrink-0 transition"
                          >
                            <Volume2 size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {answers[qi] !== null && <div className="text-sm text-muted mt-2">💡 {q.explain}</div>}
              </div>
            );
          })}
        </div>
      </div>

      {mcDone && (
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Phần 2 · Sắp xếp thành câu</div>
          {orderResult ? (
            <div className="card p-6 text-center animate-pop">
              <div className="text-5xl font-extrabold" style={{ color: (finished?.score ?? 0) >= 0.8 ? "var(--jade)" : "var(--danger)" }}>{Math.round((finished?.score ?? 0) * 100)}%</div>
              <div className="text-muted mt-1">Trắc nghiệm {mcCorrect}/{doc.quiz.length} · Sắp xếp câu {orderResult.correct}/{orderResult.total}</div>
              <p className="text-sm mt-2">{(finished?.score ?? 0) >= 0.8 ? "Tuyệt! Bạn đã hoàn thành tình huống này." : "Cần đạt 80%. Xem lại mẫu câu rồi thử lại nhé!"}</p>
              <div className="flex flex-wrap justify-center gap-2 mt-4">
                <button onClick={() => { setAnswers(doc.quiz.map(() => null)); setOrderResult(null); setFinished(null); setRound((r) => r + 1); }} className="btn btn-ghost">Làm lại</button>
                {next && <Link href={`/giao-tiep/${next.slug}`} className="btn btn-primary">Tiếp: {next.title} <ArrowRight size={16} /></Link>}
              </div>
            </div>
          ) : (
            <QuizRunner key={round} questions={questions} onComplete={onOrderDone} />
          )}
        </div>
      )}
    </section>
  );
}
