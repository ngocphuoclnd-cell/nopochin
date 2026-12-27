"use client";
import { speakWord } from "@/lib/pinyinAudio";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Volume2, Plus, Check, PenLine, Maximize2, RotateCw, Lightbulb, Eye, BookOpen, Scale, Sparkles } from "lucide-react";
import type { Word } from "@/lib/types";
import { grammarForWord } from "@/lib/crossLinks";
import { synonymsForWord } from "@/lib/synonyms";
import { speak } from "@/lib/tts";
import { checkPinyin } from "@/lib/pinyin";
import { posLabel, levelLabel } from "@/lib/levels";
import { useProgress } from "@/store/progress";
import { ToneHanzi, TonePinyin, useDisplayZh, useHz } from "@/components/common/Tone";
import { equivHanzi } from "@/lib/trad";
import { CharBreakdown } from "./CharBreakdown";
import { StrokePractice } from "@/components/hanzi/StrokePractice";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";

export interface RateButton { key: string; label: string; sub?: string; className: string; onClick: () => void }

interface Props {
  word: Word;
  rateButtons: RateButton[];
  badge?: string;
  autoSpeak?: boolean;
}

export function Flashcard({ word, rateButtons, badge, autoSpeak = true }: Props) {
  const [flipped, setFlipped] = useState(false);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<null | "exact" | "tone-wrong" | "wrong" | "revealed">(null);
  const [hint, setHint] = useState(0);
  const [stroke, setStroke] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [showExPy, setShowExPy] = useState(false);
  const [showBackPy, setShowBackPy] = useState(false);
  const settings = useProgress((s) => s.settings);
  const itemId = word.id.includes(":") ? word.id : `w:${word.id}`;
  const inReview = useProgress((s) => !!s.cards[itemId]);
  const addToReview = useProgress((s) => s.addToReview);
  const removeFromReview = useProgress((s) => s.removeFromReview);
  const hz = useHz();
  const dzh = useDisplayZh();
  const inputRef = useRef<HTMLInputElement>(null);
  const zhFront = settings.frontSide === "zh";
  const text = hz(word);

  const [prevWordId, setPrevWordId] = useState(word.id);
  if (prevWordId !== word.id) {
    setPrevWordId(word.id);
    setShowBackPy(false);
    setShowExPy(false);
  }

  const [prevZhFront, setPrevZhFront] = useState(zhFront);
  if (prevZhFront !== zhFront) {
    setPrevZhFront(zhFront);
    setFlipped(false);
    setResult(null);
    setInput("");
  }

  // phát âm khi hiện thẻ (component được remount bằng key mỗi khi đổi thẻ)
  useEffect(() => {
    if (autoSpeak && zhFront) speakWord({ hz: word.hz, pn: word.pn });
  }, [word.id, autoSpeak, zhFront, word.hz, word.pn]);

  const flip = useCallback(() => {
    setFlipped((f) => {
      if (!f) {
        if (!zhFront) speakWord({ hz: word.hz, pn: word.pn });
        setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 350);
      }
      return !f;
    });
  }, [zhFront, word.hz, word.pn]);

  const check = (overrideVal?: string) => {
    const raw = overrideVal ?? input;
    const committed = !zhFront ? commitTrailingPinyin(raw, { targetWord: word }).trim() : raw.trim();
    if (!committed) return;
    if (committed !== input) setInput(committed);
    const isHan = /\p{Script=Han}/u.test(committed);
    const r = isHan ? (equivHanzi(committed, word.hz) || (word.tr ? equivHanzi(committed, word.tr) : false) ? "exact" : "wrong") : checkPinyin(committed, word.py);
    setResult(r);
    speakWord(word);
  };

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") {
        if (stroke) { e.preventDefault(); setStroke(false); return; }
        if (zoom) { e.preventDefault(); setZoom(false); return; }
      }
      const typing = (e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA";
      if (e.key === "Enter" && typing) {
        if (!zhFront) return; // ChineseImeInput tự xử lý Enter khi gõ chữ Hán
        e.preventDefault();
        if (result) rateButtons[rateButtons.length - 1]?.onClick();
        else check();
        return;
      }
      if (typing) return;
      if (e.code === "Space") { e.preventDefault(); flip(); }
      else if (e.key.toLowerCase() === "a") speakWord(word);
      else if (flipped) {
        const b = rateButtons.find((x) => x.key === e.key);
        if (b) { e.preventDefault(); b.onClick(); }
      }
    };
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const meaning = word.vi.length ? word.vi : word.en;
  const ex = word.ex?.[0];
  const revealed = result !== null;

  return (
    <div className={zoom ? "fixed inset-0 z-50 bg-bg p-4 md:p-10 overflow-auto" : ""}>
      <div className="flip-scene">
        <div key={flipped ? "b" : "f"} className="animate-pop">
          {!flipped ? (
            <button
              onClick={flip}
              className="w-full rounded-[28px] bg-primary text-[#fffdf9] border border-gold/25 shadow-lg pattern-cloud min-h-[340px] md:min-h-[380px] p-6 flex flex-col items-center justify-center relative text-center"
            >
              <span className="absolute left-5 top-5 text-[11px] font-bold tracking-[0.18em] text-gold uppercase">
                {badge ?? `${levelLabel(word.lv)}${word.old ? ` · HSK2.0 cấp ${word.old}` : ""}`}
              </span>
              {zhFront ? (
                <>
                  <span className="han text-7xl md:text-8xl font-bold leading-tight text-[#fffdf9] drop-shadow-xs">{text}</span>
                  {settings.showPinyin && <span className="text-2xl mt-2 text-[#fff8ef] font-medium">{word.py}</span>}
                  {posLabel(word.pos) && <span className="pill border border-white/30 text-gold mt-4">{posLabel(word.pos)}</span>}
                </>
              ) : (
                <>
                  <span className="text-3xl md:text-4xl font-extrabold leading-snug max-w-xl text-[#fffdf9]">{meaning.slice(0, 2).join("; ")}</span>
                  {word.hv && <span className="mt-3 text-gold font-semibold">Hán Việt: {word.hv}</span>}
                  <span className="text-sm text-[#fff8ef]/80 mt-3">Nhớ lại chữ Hán & cách đọc</span>
                </>
              )}
              <span className="absolute bottom-4 text-xs text-[#fff8ef]/80 flex items-center gap-1"><RotateCw size={12} /> Lật thẻ<span className="hidden md:inline"> (Space)</span></span>
            </button>
          ) : (
            <div className="w-full rounded-[28px] bg-surface border border-border min-h-[300px] md:min-h-[320px] p-4 md:p-6 text-left">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <ToneHanzi hz={text} py={word.py} className="han text-5xl font-bold leading-tight" />
                  {settings.showPinyin || showBackPy ? (
                    <div
                      className={`text-xl mt-1 transition ${zhFront && input.length > 0 && !revealed ? "blur-sm select-none opacity-60" : ""}`}
                      title={zhFront && input.length > 0 && !revealed ? "Đang che tạm trong lúc bạn gõ nhớ Pinyin" : undefined}
                    >
                      <TonePinyin py={word.py} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowBackPy(true)}
                      className="mt-2 pill bg-bg-soft hover:bg-primary-soft text-xs font-semibold text-primary inline-flex items-center gap-1"
                    >
                      <Eye size={12} /> Hiện gợi ý Pinyin
                    </button>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  {word.hv && <span className="pill bg-gold-soft text-ink uppercase">Hán Việt · {word.hv}</span>}
                  {posLabel(word.pos) && <span className="pill bg-bg-soft text-muted">{posLabel(word.pos)}</span>}
                  {word.cl?.length ? <span className="pill bg-jade-soft text-jade">Lượng từ: <span className="han-sans">{dzh(word.cl.join("、"))}</span></span> : null}
                </div>
              </div>

              <div className="mt-4">
                <div className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase mb-1">Nghĩa</div>
                <ol className="list-decimal list-inside space-y-0.5 text-[15px]">
                  {meaning.slice(0, 4).map((m, i) => <li key={i}>{m}</li>)}
                </ol>
              </div>

              {/* Gõ lại để nhớ chủ động */}
              <div className="mt-4 rounded-2xl bg-bg border border-border p-3">
                <div className="flex items-start gap-2">
                  {zhFront ? (
                    <input
                      ref={inputRef}
                      value={input}
                      onChange={(e) => { setInput(e.target.value); setResult(null); }}
                      placeholder="Gõ pinyin để nhớ chủ động (vd: xue2xi2)"
                      className={`flex-1 min-w-0 rounded-xl border px-3 py-2 bg-surface outline-none ${result === "exact" ? "border-jade" : result === "wrong" ? "border-danger animate-shake" : result === "tone-wrong" ? "border-gold" : "border-border focus:border-primary"}`}
                      autoComplete="off" autoCapitalize="off" spellCheck={false}
                    />
                  ) : (
                    <ChineseImeInput
                      wrapperClassName="flex-1 min-w-0"
                      value={input}
                      onChange={(v) => { setInput(v); setResult(null); }}
                      commitFirstOnEnter
                      enableChinesePunctuation={false}
                      compactBar
                      targetWord={word}
                      onEnterSubmit={(v) => { if (result) rateButtons[rateButtons.length - 1]?.onClick(); else check(v); }}
                      placeholder="Gõ Pinyin không dấu chọn chữ Hán (hoặc bấm Shift gõ xue2xi2)…"
                      enPlaceholder="Chế độ 英: gõ Pinyin + số thanh 1-4 (vd: xue2xi2)"
                      className={`w-full rounded-xl border px-3 py-2 bg-surface han-sans outline-none ${result === "exact" ? "border-jade" : result === "wrong" ? "border-danger animate-shake" : result === "tone-wrong" ? "border-gold" : "border-border focus:border-primary"}`}
                    />
                  )}
                  <button onClick={() => check()} className="btn btn-primary !py-2 !px-3 shrink-0"><Check size={16} /></button>
                </div>
                {zhFront && !revealed && (
                  <div className="flex flex-wrap items-center gap-1 mt-2 text-[11px] text-muted">
                    <span>Chèn số thanh:</span>
                    {([
                      ["1", "1 ˉ"],
                      ["2", "2 ˊ"],
                      ["3", "3 ˇ"],
                      ["4", "4 ˋ"],
                    ] as const).map(([num, label]) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => {
                          setInput((v) => v + num);
                          setResult(null);
                          inputRef.current?.focus({ preventScroll: true });
                        }}
                        className="px-2 py-0.5 rounded-lg border border-border bg-surface hover:border-primary font-bold text-ink"
                      >
                        {label}
                      </button>
                    ))}
                    <span className="text-[10px] opacity-80 ml-1">(thanh nhẹ không cần số)</span>
                  </div>
                )}
                <div className="flex items-center gap-3 mt-2 text-xs">
                  <button onClick={() => setHint((h) => Math.min(h + 1, word.py.length))} className="text-muted hover:text-primary inline-flex items-center gap-1"><Lightbulb size={13} /> Gợi ý</button>
                  <button onClick={() => { setResult("revealed"); speakWord(word); }} className="text-muted hover:text-primary inline-flex items-center gap-1"><Eye size={13} /> Xem đáp án</button>
                  <span className="ml-auto font-semibold">
                    {result === "exact" && <span className="text-jade">✓ Chính xác!</span>}
                    {result === "tone-wrong" && <span className="text-gold">Đúng chữ, sai thanh: {word.py}</span>}
                    {result === "wrong" && <span className="text-danger">Chưa đúng — đáp án: {word.py}</span>}
                    {result === "revealed" && <span>Đáp án: {word.py}</span>}
                    {!result && hint > 0 && <span className="text-muted">{word.py.slice(0, hint)}…</span>}
                  </span>
                </div>
              </div>

              {ex && (
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-1">
                    <div className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Ví dụ</div>
                    {!settings.showPinyin && (
                      <button
                        type="button"
                        onClick={() => setShowExPy((v) => !v)}
                        className="text-[11px] font-semibold text-primary hover:underline"
                      >
                        {showExPy || revealed ? "Ẩn Pinyin ví dụ" : "Hiện Pinyin ví dụ"}
                      </button>
                    )}
                  </div>
                  <button onClick={() => speak(ex.zh)} className="text-left w-full rounded-xl hover:bg-bg-soft p-2 -m-2 transition">
                    <div className="han-sans text-lg flex items-center gap-2">
                      <Volume2 size={15} className="text-primary shrink-0" />
                      <span>
                        {ex.at !== undefined && ex.zh.startsWith(word.hz, ex.at) ? (
                          <>{dzh(ex.zh.slice(0, ex.at))}<b className="text-primary">{text}</b>{dzh(ex.zh.slice(ex.at + word.hz.length))}</>
                        ) : dzh(ex.zh)}
                      </span>
                    </div>
                    {(revealed || showExPy || settings.showPinyin) && (
                      <div className="text-xs text-muted mt-0.5">{ex.py}</div>
                    )}
                    <div className="text-sm text-muted mt-0.5">{ex.vi ?? (ex.en ? `🇬🇧 ${ex.en}` : "")}</div>
                  </button>
                </div>
              )}

              <div className="mt-4">
                <div className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase mb-1">Chiết tự</div>
                <CharBreakdown hz={text} />
              </div>
              {grammarForWord(word.hz, word.lv).length > 0 && (
                <div className="mt-4 rounded-2xl bg-primary-soft/40 border border-primary/20 p-3 space-y-1.5" data-testid="word-grammar-links">
                  <div className="text-[11px] font-bold tracking-[0.15em] text-primary uppercase flex items-center gap-1.5">
                    <BookOpen size={13} /> Ngữ pháp gắn với từ này
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {grammarForWord(word.hz, word.lv).map((g) => (
                      <Link
                        key={g.slug}
                        href={`/lo-trinh/ngu-phap/${g.slug}/`}
                        className="pill bg-surface border border-border hover:border-primary text-xs font-semibold"
                      >
                        {levelLabel(g.level)} · {g.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {synonymsForWord(word.hz).length > 0 && (
                <div className="mt-3 rounded-2xl bg-gold-soft/60 border border-gold/40 p-3 space-y-1.5" data-testid="word-synonym-links">
                  <div className="text-[11px] font-bold tracking-[0.15em] text-primary uppercase flex items-center gap-1.5">
                    <Scale size={13} /> Phân biệt từ dễ nhầm (近义词)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {synonymsForWord(word.hz).map((sg) => (
                      <Link
                        key={sg.id}
                        href={`/cong-cu/tu-dong-nghia/#${sg.id}`}
                        className="pill bg-surface border border-border hover:border-primary text-xs font-semibold han-sans"
                      >
                        {sg.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              <button onClick={flip} className="mt-4 text-xs text-muted inline-flex items-center gap-1 hover:text-primary"><RotateCw size={12} /> Xem lại mặt trước</button>
            </div>
          )}
        </div>
      </div>

      {/* thanh công cụ */}
      <div className="flex flex-wrap justify-center gap-2 mt-4">
        <button onClick={(e) => { e.currentTarget.blur(); speakWord(word); }} className="btn btn-ghost !bg-surface !text-ink !py-2 text-xs"><Volume2 size={15} /> NGHE</button>
        <button
          onClick={(e) => {
            e.currentTarget.blur();
            if (inReview) removeFromReview(itemId);
            else addToReview(itemId);
          }}
          title={inReview ? "Bấm để gỡ khỏi kho Ôn tập" : "Thêm từ vào kho Ôn tập FSRS"}
          className={`btn !py-2 text-xs ${inReview ? "bg-jade-soft text-jade border border-jade/40" : "btn-ghost !bg-surface !text-ink"}`}
        >
          {inReview ? <Check size={15} /> : <Plus size={15} />} {inReview ? "ĐÃ LƯU ÔN TẬP" : "ÔN TẬP"}
        </button>
        <button onClick={(e) => { e.currentTarget.blur(); setStroke(true); }} className="btn btn-ghost !bg-surface !text-ink !py-2 text-xs"><PenLine size={15} /> VIẾT CHỮ</button>
        <Link
          href={`/cong-cu/tro-ly-ai/?tab=sentence&target=${encodeURIComponent(word.hz)}&lv=${word.lv || 1}`}
          className="btn btn-ghost !bg-surface !text-ink !py-2 text-xs"
        >
          <Sparkles size={15} className="text-primary" /> ĐẶT CÂU AI
        </Link>
        <button onClick={(e) => { e.currentTarget.blur(); setZoom((z) => !z); }} className="btn btn-ghost !bg-surface !text-ink !py-2 text-xs"><Maximize2 size={15} /> {zoom ? "THU NHỎ" : "PHÓNG TO"}</button>
      </div>

      {/* nút chấm — ghim gọn ở đáy viewport trên desktop (lg+, nơi không có MobileNav) khi đã lật để luôn bấm được ngay không cần cuộn */}
      <div
        className={`mt-4 transition ${
          flipped
            ? "lg:sticky lg:bottom-3 lg:z-20 lg:rounded-3xl lg:bg-bg/95 lg:backdrop-blur lg:p-2 lg:border lg:border-border/80 lg:shadow-lg"
            : ""
        }`}
      >
        <div className="grid gap-2.5 sm:gap-3" style={{ gridTemplateColumns: `repeat(${rateButtons.length}, minmax(0,1fr))` }}>
          {rateButtons.map((b) => (
            <button key={b.key} disabled={!flipped} onClick={b.onClick} className={`rounded-2xl py-2.5 sm:py-3 font-bold text-sm transition disabled:opacity-40 disabled:cursor-not-allowed ${b.className}`}>
              {b.label}
              {b.sub && <span className="block text-[11px] font-medium opacity-80">{b.sub}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="text-center text-xs text-muted mt-3">
        {!flipped ? "Lật thẻ trước khi đánh dấu mức độ ghi nhớ." : "Chấm mức độ nhớ để chuyển thẻ."}
      </div>
      <div className="hidden md:flex justify-center gap-4 mt-2 text-xs text-muted">
        <span><span className="kbd">Space</span> Lật</span>
        <span><span className="kbd">A</span> Nghe</span>
        <span><span className="kbd">Enter</span> Kiểm tra</span>
        {rateButtons.map((b) => <span key={b.key}><span className="kbd">{b.key}</span> {b.label}</span>)}
      </div>
      {stroke && <StrokePractice chars={text} onClose={() => setStroke(false)} />}
    </div>
  );
}
