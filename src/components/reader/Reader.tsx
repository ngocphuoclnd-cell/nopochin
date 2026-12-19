"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Languages, Mic, Pause, Play, Plus, Check, Volume2, X, Search } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/tts";
import { levelLabel } from "@/lib/levels";
import { useProgress } from "@/store/progress";
import { syllablesWithTones } from "@/lib/pinyin";
import { lookupExact } from "@/lib/dict";

export interface Token { t: string; py?: string; vi?: string; lv?: number; hv?: string }
export interface ReadingDoc {
  slug: string; title: string; titleVi: string; level: number; topic: string; summary: string; charCount: number;
  paragraphs: { zh: string; vi: string; tokens: Token[] }[];
}

export function TokenView({ tk, showPy, toneColors, active, onClick }: { tk: Token; showPy: boolean; toneColors: boolean; active: boolean; onClick: () => void }) {
  if (!tk.py) return <span>{tk.t}</span>;
  const chars = [...tk.t];
  const syl = syllablesWithTones(tk.py);
  return (
    <button onClick={onClick} className={`inline whitespace-nowrap rounded-md px-[1px] transition ${active ? "bg-gold/40" : "hover:bg-primary-soft"}`}>
      {chars.map((c, i) => (
        <ruby key={i}>
          <span className={toneColors && syl[i] ? `t${syl[i].t}` : ""}>{c}</span>
          {showPy && <rt>{syl[i]?.s ?? ""}</rt>}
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

export function Reader({ doc, next }: { doc: ReadingDoc; next?: { slug: string; title: string; titleVi: string } }) {
  const settings = useProgress((s) => s.settings);
  const setSettings = useProgress((s) => s.setSettings);
  const markRead = useProgress((s) => s.recordQuiz);
  const isRead = useProgress((s) => !!s.lessons[`r:${doc.slug}`]?.passed);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const addToReview = useProgress((s) => s.addToReview);
  const cards = useProgress((s) => s.cards);
  const [showVi, setShowVi] = useState(false);
  const [sel, setSel] = useState<{ p: number; i: number } | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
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
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-10">
      <div className="flex items-center justify-between gap-3 mb-5">
        <Link href="/doc" className="btn btn-ghost !py-1.5 !px-3 text-xs"><ArrowLeft size={14} /> Danh sách bài</Link>
        <div className="flex gap-2">
          <button onClick={() => setSettings({ showPinyin: !settings.showPinyin })} className={`btn !py-1.5 !px-3 text-xs ${settings.showPinyin ? "btn-primary" : "btn-ghost"}`}>
            {settings.showPinyin ? <Eye size={14} /> : <EyeOff size={14} />} Pinyin
          </button>
          <button onClick={() => setShowVi((v) => !v)} className={`btn !py-1.5 !px-3 text-xs ${showVi ? "btn-primary" : "btn-ghost"}`}><Languages size={14} /> Dịch</button>
        </div>
      </div>

      <div className="card p-5 md:p-8">
        <div className="flex items-center gap-2 text-xs">
          <span className="pill bg-primary text-on-primary">{levelLabel(doc.level)}</span>
          <span className="pill bg-bg-soft text-muted">{doc.topic}</span>
          <span className="text-muted">{doc.charCount} chữ</span>
        </div>
        <h1 className="han text-4xl font-bold mt-3">{doc.title}</h1>
        <div className="text-lg font-semibold text-muted">{doc.titleVi}</div>
        <div className="flex gap-2 mt-4">
          {playing === null ? (
            <button onClick={() => playAll(0)} className="btn btn-gold !py-2"><Play size={16} /> Nghe cả bài</button>
          ) : (
            <button onClick={stop} className="btn btn-gold !py-2"><Pause size={16} /> Dừng</button>
          )}
        </div>

        <div className="mt-6 space-y-5">
          {doc.paragraphs.map((p, pi) => (
            <div key={pi} className={`group rounded-2xl p-3 -mx-3 transition ${playing === pi ? "bg-gold-soft" : ""}`}>
              <div className={`han-sans text-2xl ${settings.showPinyin ? "leading-[2.6]" : "leading-[1.9]"}`}>
                {groupTokens(p.tokens).map((grp) => (
                  <span key={grp[0].i} className="whitespace-nowrap">
                    {grp.map(({ tk, i: ti }) => (
                      <TokenView key={ti} tk={tk} showPy={settings.showPinyin} toneColors={settings.toneColors} active={sel?.p === pi && sel.i === ti} onClick={() => { setSel({ p: pi, i: ti }); speak(tk.t); }} />
                    ))}
                  </span>
                ))}
              </div>
              {showVi && <div className="text-sm text-muted mt-1">{p.vi}</div>}
              <div className="flex gap-3 mt-1 text-xs text-muted opacity-70 group-hover:opacity-100 transition">
                <button onClick={() => speak(p.zh.replace(/^[^：:]{1,6}[：:]/, ""))} className="inline-flex items-center gap-1 hover:text-primary"><Volume2 size={13} /> Nghe câu</button>
                <button onClick={() => speak(p.zh.replace(/^[^：:]{1,6}[：:]/, ""), { rate: 0.6 })} className="hover:text-primary">🐢 Chậm</button>
                <Link href={`/cong-cu/shadowing/?text=${encodeURIComponent(p.zh.replace(/^[^：:]{1,6}[：:]/, ""))}`} className="inline-flex items-center gap-1 hover:text-primary"><Mic size={13} /> Shadowing</Link>
                {!showVi && <details className="inline"><summary className="cursor-pointer hover:text-primary list-none">Xem dịch</summary><span className="block text-muted mt-1">{p.vi}</span></details>}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-3 justify-between items-center border-t border-border pt-5">
          <button onClick={finish} disabled={isRead} className="btn btn-primary">{isRead ? <><Check size={16} /> Đã đọc xong</> : "Đánh dấu đã đọc (+15 XP)"}</button>
          {next && <Link href={`/doc/${next.slug}`} className="btn btn-ghost">Bài tiếp: <span className="han">{next.title}</span> <ArrowRight size={16} /></Link>}
        </div>
      </div>

      {/* popover từ */}
      {token && (
        <div className="fixed inset-x-0 bottom-16 md:bottom-6 z-50 px-3 animate-pop">
          <div className="mx-auto max-w-md card shadow-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="han text-4xl font-bold">{token.t}</span>
                  <span className="text-lg">{token.py}</span>
                </div>
                <div className="flex gap-2 mt-1">
                  {token.lv && <span className="pill bg-primary text-on-primary">{levelLabel(token.lv)}</span>}
                  {token.hv && <span className="pill bg-gold-soft uppercase">{token.hv}</span>}
                </div>
              </div>
              <button onClick={() => setSel(null)} aria-label="Đóng"><X size={18} /></button>
            </div>
            <div className="text-sm mt-2">{shownVi ?? "—"}</div>
            <div className="flex flex-wrap gap-2 mt-3">
              <button onClick={() => speak(token.t)} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Volume2 size={14} /> Nghe</button>
              <button disabled={!!cards[itemId]} onClick={() => addToReview(itemId, { id: itemId, hz: token.t, py: token.py ?? "", vi: shownVi ?? "", hv: token.hv })} className="btn btn-ghost !py-1.5 !px-3 text-xs">
                {cards[itemId] ? <Check size={14} /> : <Plus size={14} />} {cards[itemId] ? "Đã lưu" : "Ôn tập"}
              </button>
              <Link href={`/cong-cu/tu-dien/?q=${encodeURIComponent(token.t)}`} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Search size={14} /> Từ điển</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
