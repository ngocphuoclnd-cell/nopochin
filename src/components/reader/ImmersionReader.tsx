"use client";
import { useWordLookup } from "./useWordLookup";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenText,
  Check,
  Eye,
  EyeOff,
  Gauge,
  Loader2,
  Mic,
  Pause,
  PenLine,
  Play,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { getCoreDictIndex, lookupExact } from "@/lib/dict";
import { loadChars } from "@/lib/data";
import { levelLabel } from "@/lib/levels";
import { speak, stopSpeaking } from "@/lib/tts";
import {
  IMMERSION_SAMPLES,
  analyzeTextProfile,
  deleteImmersionText,
  loadSavedImmersionTexts,
  saveImmersionText,
  segmentCustomText,
  type ImmersionParagraph,
  type SavedImmersionText,
} from "@/lib/customReader";
import { TokenView, groupTokens, type Token } from "@/components/reader/Reader";
import { StrokePractice } from "@/components/hanzi/StrokePractice";
import { useDisplayZh } from "@/components/common/Tone";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { toSimplified } from "@/lib/trad";

export function ImmersionReader() {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const settings = useProgress((s) => s.settings);
  const setSettings = useProgress((s) => s.setSettings);
  const cards = useProgress((s) => s.cards);
  const savedWords = useProgress((s) => s.saved);
  const addToReview = useProgress((s) => s.addToReview);
  const [finished, setFinished] = useState(false);
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);

  const [title, setTitle] = useState(IMMERSION_SAMPLES[0].title);
  const [rawText, setRawText] = useState(IMMERSION_SAMPLES[0].text);
  const [paragraphs, setParagraphs] = useState<ImmersionParagraph[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [highlightMode, setHighlightMode] = useState<"none" | "unknown" | "high">("none");
  const [dictVi, setDictVi] = useState<{ key: string; vi: string } | null>(null);
  const [strokeChars, setStrokeChars] = useState<string | null>(null);
  const { sel, panel, open, close } = useWordLookup(!!strokeChars);
  const [playing, setPlaying] = useState<number | null>(null);
  const [shelf, setShelf] = useState<SavedImmersionText[]>(() =>
    typeof window === "undefined" ? [] : loadSavedImmersionTexts(),
  );
  const [savedNotice, setSavedNotice] = useState("");
  const stopRef = useRef(false);

  useEffect(() => () => stopSpeaking(), []);

  // Tập từ đã lưu/học để tính độ phủ từ vựng cá nhân
  const knownHanziSet = useMemo(() => {
    const set = new Set<string>();
    for (const sw of Object.values(savedWords)) {
      if (sw.hz) set.add(toSimplified(sw.hz));
    }
    return set;
  }, [savedWords]);

  const handleAnalyze = async (overrideText?: string, overrideTitle?: string) => {
    const textToParse = (overrideText ?? rawText).trim();
    if (!textToParse) return;
    if (overrideText !== undefined) setRawText(overrideText);
    if (overrideTitle !== undefined) setTitle(overrideTitle);
    setBusy(true);
    close();
    stopSpeaking();
    setPlaying(null);
    try {
      const [coreIdx, chars, { pinyin }] = await Promise.all([
        getCoreDictIndex(),
        loadChars().catch(() => undefined),
        import("pinyin-pro"),
      ]);
      const parsed = segmentCustomText(textToParse, coreIdx, chars, pinyin);
      setParagraphs(parsed);
      setFinished(false);
    } finally {
      setBusy(false);
    }
  };

  const profile = useMemo(
    () => (paragraphs ? analyzeTextProfile(paragraphs, knownHanziSet) : null),
    [paragraphs, knownHanziSet],
  );

  const token: Token | null = sel && paragraphs ? paragraphs[sel.p]?.tokens[sel.i] ?? null : null;
  const itemId = token ? `s:${toSimplified(token.t)}|${token.py ?? ""}` : "";

  useEffect(() => {
    if (!token || token.vi) return;
    let active = true;
    lookupExact(toSimplified(token.t))
      .then((hits) => {
        if (active && hits[0]?.vi?.length) setDictVi({ key: token.t, vi: hits[0].vi.slice(0, 3).join("; ") });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const shownVi = token?.vi ?? (token && dictVi?.key === token.t ? dictVi.vi : undefined);
  const showPy = mounted && settings.showPinyin;

  const playAll = async () => {
    if (!paragraphs) return;
    stopRef.current = false;
    for (let p = 0; p < paragraphs.length; p++) {
      if (stopRef.current) break;
      setPlaying(p);
      await speak(paragraphs[p].zh);
    }
    setPlaying(null);
  };

  const stopAudio = () => {
    stopRef.current = true;
    stopSpeaking();
    setPlaying(null);
  };

  const handleSaveShelf = () => {
    if (!rawText.trim()) return;
    setShelf(saveImmersionText(title, rawText));
    setSavedNotice("✓ Đã lưu bài vào Tủ đọc cá nhân trên trình duyệt.");
    setTimeout(() => setSavedNotice(""), 3000);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/doc/" className="btn btn-ghost !py-1.5 !px-3 text-xs">
          <ArrowLeft size={14} /> Kho 26 bài đọc phân cấp
        </Link>
        {paragraphs && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSettings({ showPinyin: !settings.showPinyin })}
              className={`btn !py-1.5 !px-3 text-xs ${showPy ? "btn-primary" : "btn-ghost"}`}
            >
              {showPy ? <Eye size={14} /> : <EyeOff size={14} />} Pinyin
            </button>
            <button type="button" onClick={() => setParagraphs(null)} className="btn btn-ghost !py-1.5 !px-3 text-xs">
              <PenLine size={14} /> Đổi văn bản
            </button>
          </div>
        )}
      </div>

      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase flex items-center gap-1.5">
          <BookOpenText size={14} /> Immersion Studio · Đọc Mọi Thứ (HSK 1–9+)
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-2">Phòng Đọc Mở Tự Nạp Văn Bản</h1>
        <p className="text-muted mt-1.5 text-sm md:text-base">
          Dán bất kỳ bài báo, truyện, hợp đồng hay bài luận tiếng Trung nào (tối đa 5.000 chữ) để tự động tách từ, gắn Pinyin ngữ cảnh, Hán Việt, đo phân bổ cấp độ HSK 1–9 và lưu từ mới thẳng vào FSRS.
        </p>
      </div>

      {/* CHẾ ĐỘ NHẬP VĂN BẢN */}
      {!paragraphs && (
        <div className="space-y-5">
          <div className="card p-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="imm-title" className="text-xs font-bold uppercase tracking-wider text-muted">
                Tiêu đề bài đọc (tùy chọn)
              </label>
              <input
                id="imm-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Bản tin công nghệ, Email đối tác, Chương 1 tiểu thuyết…"
                className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="imm-body" className="text-xs font-bold uppercase tracking-wider text-muted">
                  Dán văn bản tiếng Trung (Giản thể hoặc Phồn thể)
                </label>
                <span className="text-xs text-muted tabular-nums shrink-0">{rawText.length}/5000 ký tự</span>
              </div>
              <textarea
                id="imm-body"
                data-testid="immersion-textarea"
                rows={7}
                maxLength={5000}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Dán đoạn văn bản tiếng Trung vào đây…"
                className="w-full rounded-2xl border-2 border-border bg-bg p-4 text-base han-sans leading-relaxed outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || !rawText.trim()}
                onClick={() => handleAnalyze()}
                data-testid="immersion-analyze-btn"
                className="btn btn-primary !px-6 !py-2.5"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {busy ? "Đang tách từ & phân tích…" : "Phân tích & Bắt đầu đọc"}
              </button>
              <button type="button" disabled={!rawText.trim()} onClick={handleSaveShelf} className="btn btn-ghost !py-2.5 text-sm">
                <Save size={15} /> Lưu vào Tủ đọc
              </button>
              <button type="button" onClick={() => { setTitle(""); setRawText(""); }} className="btn btn-ghost !py-2.5 text-sm text-muted">
                Xóa trắng
              </button>
            </div>
            {savedNotice && <div className="text-xs text-jade font-semibold">{savedNotice}</div>}
          </div>

          {/* Mẫu thực chiến 1 chạm */}
          <section className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-muted">Hoặc thử nhanh 4 văn bản mẫu thực chiến</div>
            <div className="grid sm:grid-cols-2 gap-3">
              {IMMERSION_SAMPLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleAnalyze(s.text, s.title)}
                  className="card p-4 text-left hover:border-primary transition space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm">{s.title}</span>
                    <span className="pill bg-gold-soft !text-[10px] shrink-0">{s.tag}</span>
                  </div>
                  <p className="text-xs text-muted han-sans line-clamp-2">{dzh(s.text)}</p>
                </button>
              ))}
            </div>
          </section>

          {/* Tủ đọc cá nhân */}
          {mounted && shelf.length > 0 && (
            <section className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">Tủ đọc đã lưu của bạn ({shelf.length}/15)</div>
              <div className="grid sm:grid-cols-2 gap-2.5 [&>*]:min-w-0">
                {shelf.map((item) => (
                  <div key={item.id} className="card p-3.5 flex items-center justify-between gap-2 min-w-0 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => handleAnalyze(item.text, item.title)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="font-bold text-sm truncate hover:text-primary">{item.title}</div>
                      <div className="text-xs text-muted truncate han-sans">{dzh(item.text)}</div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Xóa bài ${item.title}`}
                      onClick={() => setShelf(deleteImmersionText(item.id))}
                      className="p-1.5 rounded-lg hover:bg-danger-soft text-danger shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* CHẾ ĐỘ ĐỌC & PHÂN TÍCH TƯƠNG TÁC */}
      {paragraphs && profile && (
        <div className="space-y-5" data-testid="immersion-reader-view">
          {/* Bảng chẩn đoán độ khó HSK 1–9 */}
          <section className="card p-4 md:p-5 space-y-3" data-testid="immersion-profile">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-primary">Chẩn đoán độ khó văn bản</div>
                <div className="text-lg font-extrabold">{title || "Văn bản tùy chỉnh"}</div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="pill bg-primary text-on-primary">Ước lượng: {levelLabel(profile.estimatedLevel)}</span>
                <span className="pill bg-bg-soft">{profile.charCount} chữ Hán · {profile.uniqueWords} từ</span>
                {profile.knownWords > 0 && (
                  <span className="pill bg-jade-soft text-jade">Đã lưu FSRS: {profile.knownPct}%</span>
                )}
              </div>
            </div>

            {profile.uniqueWords > 0 && (
              <div className="space-y-1.5">
                <div className="h-2.5 rounded-full overflow-hidden flex bg-bg-soft">
                  <div style={{ width: `${(profile.byBand.hsk13 / profile.uniqueWords) * 100}%` }} className="bg-jade" title="HSK 1–3" />
                  <div style={{ width: `${(profile.byBand.hsk46 / profile.uniqueWords) * 100}%` }} className="bg-gold" title="HSK 4–6" />
                  <div style={{ width: `${(profile.byBand.hsk79 / profile.uniqueWords) * 100}%` }} className="bg-primary" title="HSK 7–9" />
                  <div style={{ width: `${(profile.byBand.extra / profile.uniqueWords) * 100}%` }} className="bg-muted/50" title="Ngoài HSK" />
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-muted">
                  <span><b className="text-jade">●</b> HSK 1–3: {profile.byBand.hsk13}</span>
                  <span><b className="text-gold">●</b> HSK 4–6: {profile.byBand.hsk46}</span>
                  <span><b className="text-primary">●</b> HSK 7–9: {profile.byBand.hsk79}</span>
                  <span><b className="text-muted">●</b> Ngoài HSK / Thuật ngữ: {profile.byBand.extra}</span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border">
              <div className="flex flex-wrap gap-1.5">
                {playing === null ? (
                  <button type="button" onClick={playAll} className="btn btn-gold !py-1.5 !px-3.5 text-xs">
                    <Play size={14} /> Nghe cả bài
                  </button>
                ) : (
                  <button type="button" onClick={stopAudio} className="btn btn-gold !py-1.5 !px-3.5 text-xs">
                    <Pause size={14} /> Dừng đọc
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1 text-xs">
                {([
                  ["none", "Mặc định"],
                  ["high", "Tô nổi từ HSK 5–9+"],
                  ["unknown", "Tô nổi từ chưa lưu"],
                ] as const).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setHighlightMode(k)}
                    className={`pill !px-2.5 !py-1 ${highlightMode === k ? "bg-primary text-on-primary" : "bg-bg-soft text-muted"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Nội dung đọc tương tác */}
          <div className="card p-5 md:p-8 space-y-5" data-testid="immersion-reader-text">
            {paragraphs.map((p, pi) => (
              <div key={pi} className={`group rounded-2xl p-3 -mx-3 transition ${playing === pi ? "bg-gold-soft" : ""}`}>
                <div lang="zh" className={`han-sans text-2xl ${showPy ? "leading-[2.6]" : "leading-[1.95]"}`}>
                  {groupTokens(p.tokens).map((grp) => (
                    <span key={grp[0].i} className="sm:whitespace-nowrap">
                      {grp.map(({ tk, i: ti }) => {
                        const isHigh = tk.py && (tk.lv === undefined || tk.lv >= 5);
                        const isUnknown = tk.py && !knownHanziSet.has(toSimplified(tk.t));
                        const markBg =
                          highlightMode === "high" && isHigh
                            ? "bg-primary-soft/75 rounded-md"
                            : highlightMode === "unknown" && isUnknown
                              ? "bg-gold-soft/80 rounded-md"
                              : "";
                        return (
                          <span key={ti} className={markBg}>
                            <TokenView
                              tk={tk}
                              showPy={showPy}
                              toneColors={settings.toneColors}
                              active={sel?.p === pi && sel.i === ti}
                              onClick={button => {
                                open(button, pi, ti);
                                speak(tk.t);
                              }}
                            />
                          </span>
                        );
                      })}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-muted transition">
                  <button type="button" onClick={() => speak(p.zh)} className="inline-flex items-center gap-1 hover:text-primary">
                    <Volume2 size={13} /> Nghe đoạn
                  </button>
                  <button type="button" onClick={() => speak(p.zh, { rate: 0.65 })} className="inline-flex items-center gap-1 hover:text-primary">
                    <Gauge size={13} /> Chậm
                  </button>
                  <Link href={`/cong-cu/shadowing/?text=${encodeURIComponent(p.zh.slice(0, 120))}`} className="inline-flex items-center gap-1 hover:text-primary">
                    <Mic size={13} /> Shadowing
                  </Link>
                  <Link
                    href={`/cong-cu/tro-ly-ai/?tab=translate&dir=zh2vi&source=${encodeURIComponent(p.zh.slice(0, 320))}&lv=${profile.estimatedLevel}`}
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    <Sparkles size={13} /> Tự dịch AI
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <button className="btn btn-primary" type="button" disabled={finished} onClick={() => {
            setFinished(true);
            addXp(5);
            logActivity("read");
            logActivity("immersion");
          }}>{finished ? "Đã hoàn tất bài đọc" : "Đánh dấu đã đọc"}</button>
        </div>
      )}

      {/* Popover giải nghĩa từ khi chạm */}
      {token && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 z-50 px-3 animate-pop" data-testid="immersion-word-popover">
          <div ref={panel} role="dialog" aria-label="Chú giải từ" className="word-panel max-h-[70dvh] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] mx-auto max-w-md card !bg-surface shadow-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <span lang="zh" className="han text-4xl font-bold">{dzh(token.t)}</span>
                  <span className="text-lg">{token.py}</span>
                </div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {token.lv ? <span className="pill bg-primary text-on-primary">{levelLabel(token.lv)}</span> : <span className="pill bg-bg-soft text-muted">Ngoài HSK</span>}
                  {token.hv && <span className="pill bg-gold-soft uppercase">{token.hv}</span>}
                </div>
              </div>
              <button type="button" onClick={close} aria-label="Đóng chú giải từ">
                <X size={18} />
              </button>
            </div>
            <div className="text-sm mt-2">{shownVi ?? "Đang tra nghĩa…"}</div>
            <div className="flex flex-wrap gap-2 mt-3">
              <button type="button" onClick={() => speak(token.t)} className="btn btn-ghost !py-1.5 !px-3 text-xs">
                <Volume2 size={14} /> Nghe
              </button>
              <button
                type="button"
                data-testid="immersion-save-word"
                disabled={!!cards[itemId]}
                onClick={() =>
                  addToReview(itemId, {
                    id: itemId,
                    hz: toSimplified(token.t),
                    tr: dzh(token.t) !== toSimplified(token.t) ? dzh(token.t) : undefined,
                    py: token.py ?? "",
                    vi: shownVi ?? "",
                    hv: token.hv,
                  })
                }
                className="btn btn-ghost !py-1.5 !px-3 text-xs"
              >
                {cards[itemId] ? <Check size={14} /> : <Plus size={14} />} {cards[itemId] ? "Đã lưu" : "Ôn tập"}
              </button>
              <button type="button" onClick={() => setStrokeChars(dzh(token.t))} className="btn btn-ghost !py-1.5 !px-3 text-xs">
                <PenLine size={14} /> Viết nét
              </button>
              <Link href={`/cong-cu/tu-dien/?q=${encodeURIComponent(token.t)}`} className="btn btn-ghost !py-1.5 !px-3 text-xs">
                <Search size={14} /> Từ điển
              </Link>
              <Link
                href={`/cong-cu/tro-ly-ai/?tab=sentence&target=${encodeURIComponent(toSimplified(token.t))}&lv=${token.lv ?? profile?.estimatedLevel ?? 4}`}
                className="btn btn-ghost !py-1.5 !px-3 text-xs"
              >
                <Sparkles size={14} className="text-primary" /> Đặt câu AI
              </Link>
            </div>
          </div>
        </div>
      )}

      {strokeChars && <StrokePractice chars={strokeChars} onClose={() => setStrokeChars(null)} />}
    </div>
  );
}
