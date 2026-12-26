"use client";
import { useWordLookup } from "./useWordLookup";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Languages, Mic, Pause, Play, Plus, Check, Volume2, X, Search, ClipboardCheck, Sparkles, Gauge } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/tts";
import { levelLabel } from "@/lib/levels";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { syllablesWithTones } from "@/lib/pinyin";
import { lookupExact } from "@/lib/dict";
import { useDisplayZh } from "@/components/common/Tone";

export interface Token { t: string; py?: string; vi?: string; lv?: number; hv?: string }
export interface ReadingDoc {
  slug: string; title: string; titleVi: string; level: number; topic: string; summary: string; charCount: number;
  paragraphs: { zh: string; vi: string; tokens: Token[] }[];
}

export function TokenView({ tk, showPy, toneColors, active, onClick }: { tk: Token; showPy: boolean; toneColors: boolean; active: boolean; onClick: (button: HTMLButtonElement) => void }) {
  const dzh = useDisplayZh();
  if (!tk.py) return <span>{dzh(tk.t)}</span>;
  const shown = dzh(tk.t);
  const chars = [...shown];
  const syl = syllablesWithTones(tk.py);
  // Gộp âm cuốn lưỡi 儿 vào cùng ruby với chữ liền trước (vd 点儿 -> diǎnr) tránh hiện "点 diǎnr 儿" thừa
  const isErhuaMerged = chars.length >= 2 && chars.length === syl.length + 1 && chars[chars.length - 1] === "儿" && syl[syl.length - 1]?.s.endsWith("r");
  const units = isErhuaMerged
    ? [
        ...chars.slice(0, -2).map((c, idx) => ({ text: c, s: syl[idx] })),
        { text: chars.slice(-2).join(""), s: syl[syl.length - 1] },
      ]
    : chars.map((c, idx) => ({ text: c, s: syl[idx] }));
  return (
    <button type="button" lang="zh" aria-haspopup="dialog" aria-expanded={active} onClick={e => onClick(e.currentTarget)} className={`inline whitespace-nowrap rounded-md px-[1px] transition ${active ? "bg-gold/40" : "hover:bg-primary-soft"}`}>
      {units.map((u, i) => (
        <ruby key={i}>
          <span className={toneColors && u.s ? `t${u.s.t}` : ""}>{u.text}</span>
          {showPy && <rt>{u.s?.s ?? ""}</rt>}
        </ruby>
      ))}
    </button>
  );
}

/** ghép dấu câu vào từ đứng trước để không bị xuống dòng lẻ loự */
export function groupTokens(tokens: Token[]) {
  const groups: { tk: Token; i: number }[][] = [];
  tokens.forEach((tk, i) => {
    if (!tk.py && groups.length && !/^[“《（(「]/.test(tk.t)) groups[groups.length - 1].push({ tk, i });
    else groups.push([{ tk, i }]);
  });
  return groups;
}

interface ReadingCheckQ {
  prompt: string;
  zhRef?: string;
  options: string[];
  answerIdx: number;
}

const FALLBACK_DISTRACTORS_VI = [
  "Xin lỗi, hôm nay tàu điện ngầm đóng cửa sớm hơn thường lệ.",
  "Thời tiết tuần sau chuyển lạnh và có mưa lớn cả ngày.",
  "Thư viện trường chỉ mở cửa vào sáng thứ bảy hằng tuần.",
  "chìa khóa; ổ khóa",
  "sân bay quốc tế",
  "thực đơn nhà hàng",
];

/** Tách đúng 1 câu văn đầu tiên (hỗ trợ cả dấu chấm tiếng Việt `.` lẫn `。！？`) */
function firstSentence(s: string): string {
  const clean = s.replace(/^[^：:]{1,8}[：:]\s*/, "").trim();
  const m = clean.match(/^.*?(?:[。！？!?]|\.(?=\s|$))/);
  const picked = m ? m[0].trim() : clean;
  if (picked.length > 130) {
    const cut = picked.slice(0, 125);
    const sp = cut.lastIndexOf(" ");
    return (sp > 60 ? cut.slice(0, sp) : cut) + "…";
  }
  return picked;
}

/** Tự động sinh 2 câu hỏi kiểm tra đọc hiểu bám sát câu văn & từ vựng xuất hiện thực tế trong bài */
function buildReadingComprehension(doc: ReadingDoc): ReadingCheckQ[] {
  const validParas = doc.paragraphs.filter((p) => firstSentence(p.zh).length >= 4 && firstSentence(p.vi).length >= 6);
  const out: ReadingCheckQ[] = [];

  if (validParas.length >= 2) {
    const targetIdx = Math.min(1, validParas.length - 1);
    const target = validParas[targetIdx];
    const targetZh = firstSentence(target.zh);
    const rightVi = firstSentence(target.vi).replace(/^[“"]|[”"]$/g, "").trim();
    const others = validParas
      .filter((_, idx) => idx !== targetIdx)
      .map((p) => firstSentence(p.vi).replace(/^[“"]|[”"]$/g, "").trim())
      .filter((v) => v && v !== rightVi);
    for (const fb of FALLBACK_DISTRACTORS_VI.slice(0, 3)) {
      if (others.length < 3 && !others.includes(fb)) others.push(fb);
    }
    const rawOpts = [rightVi, ...others.slice(0, 3)];
    // Xoay vị trí đáp án ổn định theo độ dài slug để không nhảy mỗi lần render
    const shift = doc.slug.length % rawOpts.length;
    const rotated = rawOpts.map((_, idx) => rawOpts[(idx + shift) % rawOpts.length]);
    out.push({
      prompt: `Câu “${targetZh}” trong bài có ý nghĩa là gì?`,
      zhRef: targetZh,
      options: rotated,
      answerIdx: rotated.indexOf(rightVi),
    });
  }

  // Câu 2: Từ vựng HSK trọng tâm trong ngữ cảnh bài đọc (bỏ qua tên riêng hoặc chú giải tiểu sử dài)
  const contentTokens: Token[] = [];
  const seenWord = new Set<string>();
  for (const p of doc.paragraphs) {
    for (const tk of p.tokens) {
      if (
        tk.py &&
        tk.vi &&
        tk.lv !== undefined &&
        tk.vi.length <= 45 &&
        !/\d{4}/.test(tk.vi) &&
        !/^[\p{Script=Han}\s,，、()]+$/u.test(tk.vi) &&
        [...tk.t].length >= 1 &&
        !/^(của|là|tôi|bạn|không|có)$/i.test(tk.vi.trim()) &&
        !seenWord.has(tk.t)
      ) {
        seenWord.add(tk.t);
        contentTokens.push(tk);
      }
    }
  }
  if (contentTokens.length >= 2) {
    const pick = contentTokens[Math.min(2, contentTokens.length - 1)];
    const rightMeaning = pick.vi!;
    const dist = contentTokens
      .filter((t) => t.t !== pick.t && t.vi !== rightMeaning)
      .map((t) => t.vi!)
      .slice(0, 3);
    for (const fb of FALLBACK_DISTRACTORS_VI.slice(3)) {
      if (dist.length < 3 && !dist.includes(fb)) dist.push(fb);
    }
    const rawOpts = [rightMeaning, ...dist.slice(0, 3)];
    const shift = (doc.slug.length + 1) % rawOpts.length;
    const rotated = rawOpts.map((_, idx) => rawOpts[(idx + shift) % rawOpts.length]);
    out.push({
      prompt: `Từ “${pick.t}” (${pick.py}) trong bài đọc mang nghĩa nào sau đây?`,
      zhRef: pick.t,
      options: rotated,
      answerIdx: rotated.indexOf(rightMeaning),
    });
  }

  return out;
}

export function Reader({ doc, next }: { doc: ReadingDoc; next?: { slug: string; title: string; titleVi: string } }) {
  const mounted = useMounted();
  const settings = useProgress((s) => s.settings);
  const setSettings = useProgress((s) => s.setSettings);
  const showPy = mounted && settings.showPinyin;
  const dzh = useDisplayZh();
  const markRead = useProgress((s) => s.recordQuiz);
  const isRead = useProgress((s) => !!s.lessons[`r:${doc.slug}`]?.passed);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const addToReview = useProgress((s) => s.addToReview);
  const cards = useProgress((s) => s.cards);
  const [showVi, setShowVi] = useState(false);
  const { sel, panel, open, close } = useWordLookup();
  const [playing, setPlaying] = useState<number | null>(null);
  const [compAns, setCompAns] = useState<Record<number, number>>({});
  const [compBonusGiven, setCompBonusGiven] = useState(false);
  const compQs = useMemo(() => buildReadingComprehension(doc), [doc]);
  const stopRef = useRef(false);

  useEffect(() => () => stopSpeaking(), []);

  const playAll = async (from = 0) => {
    stopRef.current = false;
    for (let p = from; p < doc.paragraphs.length; p++) {
      if (stopRef.current) break;
      setPlaying(p);
      await speak(doc.paragraphs[p].zh.replace(/^[^：:]{1,6}[：:]/, ""));
    }
    setPlaying(null);
  };
  const stop = () => { stopRef.current = true; stopSpeaking(); setPlaying(null); };

  const token = sel ? doc.paragraphs[sel.p].tokens[sel.i] : null;
  const [dictVi, setDictVi] = useState<{ key: string; vi: string } | null>(null);
  const itemId = token ? `s:${token.t}|${token.py}` : "";

  useEffect(() => {
    if (!token || token.vi) return;
    let active = true;
    lookupExact(token.t)
      .then((hits) => {
        if (active && hits[0]?.vi?.length) setDictVi({ key: token.t, vi: hits[0].vi.slice(0, 3).join("; ") });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const shownVi = token?.vi ?? (token && dictVi?.key === token.t ? dictVi.vi : undefined);

  const finish = () => {
    if (!isRead) { markRead(`r:${doc.slug}`, 1); addXp(15); logActivity("read"); }
  };

  return (
    <div className="reader-page mx-auto max-w-3xl px-4 pt-6 pb-10 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link href="/doc" className="btn btn-ghost !py-1.5 !px-3 text-xs"><ArrowLeft size={14} /> Danh sách bài</Link>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setSettings({ showPinyin: !settings.showPinyin })} className={`btn !py-1.5 !px-3 text-xs ${showPy ? "btn-primary" : "btn-ghost"}`}>
            {showPy ? <Eye size={14} /> : <EyeOff size={14} />} Pinyin
          </button>
          <button onClick={() => setShowVi((v) => !v)} className={`btn !py-1.5 !px-3 text-xs ${showVi ? "btn-primary" : "btn-ghost"}`}><Languages size={14} /> Dịch</button>
        </div>
      </div>

      <div className="card p-5 md:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="pill bg-primary text-on-primary">{levelLabel(doc.level)}</span>
          <span className="pill bg-bg-soft text-muted">{doc.topic}</span>
          <span className="text-muted">{doc.charCount} chữ</span>
        </div>
        <h1 lang="zh" className="han text-4xl font-bold mt-3">{dzh(doc.title)}</h1>
        <div className="text-lg font-semibold text-muted">{doc.titleVi}</div>
        <div className="flex flex-wrap gap-2 mt-4">
          {playing === null ? (
            <button onClick={() => playAll(0)} className="btn btn-gold !py-2"><Play size={16} /> Nghe cả bài</button>
          ) : (
            <button onClick={stop} className="btn btn-gold !py-2"><Pause size={16} /> Dừng</button>
          )}
        </div>

        <div className="mt-6 space-y-5">
          {doc.paragraphs.map((p, pi) => (
            <div key={pi} className={`group rounded-2xl p-3 -mx-3 transition ${playing === pi ? "bg-gold-soft" : ""}`}>
              <div lang="zh" className={`han-sans text-2xl ${showPy ? "leading-[2.6]" : "leading-[1.9]"}`}>
                {groupTokens(p.tokens).map((grp) => (
                  <span key={grp[0].i} className="sm:whitespace-nowrap">
                    {grp.map(({ tk, i: ti }) => (
                      <TokenView key={ti} tk={tk} showPy={showPy} toneColors={settings.toneColors} active={sel?.p === pi && sel.i === ti} onClick={button => { open(button, pi, ti); speak(tk.t); }} />
                    ))}
                  </span>
                ))}
              </div>
              {showVi && <div className="text-sm text-muted mt-1">{p.vi}</div>}
              <div className="flex flex-wrap gap-3 mt-1 text-xs text-muted opacity-70 group-hover:opacity-100 transition">
                <button onClick={() => speak(p.zh.replace(/^[^：:]{1,6}[：:]/, ""))} className="inline-flex items-center gap-1 hover:text-primary"><Volume2 size={13} /> Nghe câu</button>
                <button onClick={() => speak(p.zh.replace(/^[^：:]{1,6}[：:]/, ""), { rate: 0.6 })} className="inline-flex items-center gap-1 hover:text-primary"><Gauge size={13} /> Chậm</button>
                <Link href={`/cong-cu/shadowing/?text=${encodeURIComponent(p.zh.replace(/^[^：:]{1,6}[：:]/, ""))}&vi=${encodeURIComponent(p.vi.replace(/^[^：:]{1,8}[：:]\s*/, ""))}`} className="inline-flex items-center gap-1 hover:text-primary"><Mic size={13} /> Shadowing</Link>
                <Link
                  href={`/cong-cu/tro-ly-ai/?tab=translate&dir=zh2vi&source=${encodeURIComponent(p.zh.replace(/^[^：:]{1,6}[：:]/, "").slice(0, 320))}&ref=${encodeURIComponent(p.vi.replace(/^[^：:]{1,8}[：:]\s*/, "").slice(0, 380))}&lv=${doc.level}`}
                  className="inline-flex items-center gap-1 hover:text-primary"
                >
                  <Sparkles size={13} /> Tự dịch AI
                </Link>
                {!showVi && <details className="inline"><summary className="cursor-pointer hover:text-primary list-none">Xem dịch</summary><span className="block text-muted mt-1">{p.vi}</span></details>}
              </div>
            </div>
          ))}
        </div>

        {compQs.length > 0 && (
          <div className="mt-8 border-t border-border pt-6 space-y-4" data-testid="reading-comprehension">
            <div className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <ClipboardCheck size={15} /> Kiểm tra nhanh đọc hiểu ({compQs.length} câu)
            </div>
            {compQs.map((cq, qi) => {
              const picked = compAns[qi];
              return (
                <div key={qi} className="rounded-2xl bg-bg border border-border p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm han-sans">{qi + 1}. {dzh(cq.prompt)}</div>
                    {cq.zhRef && (
                      <button
                        type="button"
                        onClick={() => speak(cq.zhRef!)}
                        aria-label="Nghe câu trích dẫn"
                        className="p-1 text-primary hover:bg-primary-soft rounded-lg shrink-0"
                      >
                        <Volume2 size={14} />
                      </button>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {cq.options.map((opt, oi) => {
                      const cls =
                        picked === undefined
                          ? "border-border bg-surface hover:border-primary"
                          : oi === cq.answerIdx
                            ? "border-jade bg-jade-soft font-semibold"
                            : oi === picked
                              ? "border-danger bg-danger-soft"
                              : "border-border bg-surface opacity-60";
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => {
                            if (picked !== undefined) return;
                            const nextAns = { ...compAns, [qi]: oi };
                            setCompAns(nextAns);
                            if (
                              !compBonusGiven &&
                              Object.keys(nextAns).length === compQs.length &&
                              compQs.every((qItem, idx) => nextAns[idx] === qItem.answerIdx)
                            ) {
                              addXp(5);
                              setCompBonusGiven(true);
                            }
                          }}
                          className={`text-left rounded-xl border-2 px-3 py-2 text-xs sm:text-sm transition ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3 justify-between items-center border-t border-border pt-5">
          <button onClick={finish} disabled={isRead} className="btn btn-primary">{isRead ? <><Check size={16} /> Đã đọc xong</> : "Đánh dấu đã đọc (+15 XP)"}</button>
          {next && <Link href={`/doc/${next.slug}`} className="btn btn-ghost">Bài tiếp: <span lang="zh" className="han">{dzh(next.title)}</span> <ArrowRight size={16} /></Link>}
        </div>
      </div>

      {/* popover từ */}
      {token && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 z-50 px-3 animate-pop">
          <div ref={panel} role="dialog" aria-label="Chú giải từ" className="word-panel max-h-[70dvh] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] mx-auto max-w-md card shadow-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <span lang="zh" className="han text-4xl font-bold">{dzh(token.t)}</span>
                  <span className="text-lg">{token.py}</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {token.lv && <span className="pill bg-primary text-on-primary">{levelLabel(token.lv)}</span>}
                  {token.hv && <span className="pill bg-gold-soft uppercase">{token.hv}</span>}
                </div>
              </div>
              <button onClick={close} aria-label="Đóng"><X size={18} /></button>
            </div>
            <div className="text-sm mt-2">{shownVi ?? "—"}</div>
            <div className="flex flex-wrap gap-2 mt-3">
              <button onClick={() => speak(token.t)} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Volume2 size={14} /> Nghe</button>
              <button disabled={!!cards[itemId]} onClick={() => addToReview(itemId, { id: itemId, hz: token.t, tr: dzh(token.t) !== token.t ? dzh(token.t) : undefined, py: token.py ?? "", vi: shownVi ?? "", hv: token.hv })} className="btn btn-ghost !py-1.5 !px-3 text-xs">
                {cards[itemId] ? <Check size={14} /> : <Plus size={14} />} {cards[itemId] ? "Đã lưu" : "Ôn tập"}
              </button>
              <Link href={`/cong-cu/tu-dien/?q=${encodeURIComponent(token.t)}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Search size={14} /> Từ điển</Link>
              <Link href={`/cong-cu/tro-ly-ai/?tab=sentence&target=${encodeURIComponent(token.t)}&lv=${token.lv ?? doc.level}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Sparkles size={14} className="text-primary" /> Đặt câu AI</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
