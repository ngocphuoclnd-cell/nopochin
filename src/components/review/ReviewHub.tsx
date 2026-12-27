"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Brain, Clock, Layers, Plus, Play, Trash2, Pencil, Sprout, Trees, BookCopy, Bookmark, Zap, Download, Upload } from "lucide-react";
import { useProgress, type CustomDeck } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { isDue, State } from "@/lib/srs";
import { todayKey } from "@/lib/date";
import { ReviewSession } from "./ReviewSession";
import { DeckEditor } from "./DeckEditor";
import { hardItems } from "@/lib/stats";
import { useDisplayZh } from "@/components/common/Tone";
import { buildDeckExport, parseCustomDeckImport, pickCramCards } from "@/lib/deckShare";

export function ReviewHub() {
  const router = useRouter();
  const params = useSearchParams();
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const trad = useProgress((s) => s.settings.traditional);
  const cards = useProgress((s) => s.cards);
  const saved = useProgress((s) => s.saved);
  const decks = useProgress((s) => s.decks);
  const reviewsByDay = useProgress((s) => s.reviewsByDay);
  const deleteDeck = useProgress((s) => s.deleteDeck);
  const upsertDeck = useProgress((s) => s.upsertDeck);
  const removeSavedWord = useProgress((s) => s.removeSavedWord);
  const addToReview = useProgress((s) => s.addToReview);
  const [session, setSession] = useState<{ ids: string[]; title: string } | null>(null);
  const [khoDismissed, setKhoDismissed] = useState(false);
  const [editing, setEditing] = useState<CustomDeck | "new" | null>(null);
  const [deckNotice, setDeckNotice] = useState("");
  const importRef = useRef<HTMLInputElement>(null);

  const khoParam = params.get("kho") === "1";
  const autoKhoSession = useMemo(() => {
    if (!mounted || !khoParam || khoDismissed) return null;
    const ids = hardItems(cards, 3);
    return ids.length ? { ids, title: "Ôn từ khó" } : null;
  }, [mounted, khoParam, khoDismissed, cards]);

  const activeSession = session ?? autoKhoSession;
  const savedList = useMemo(() => Object.values(saved), [saved]);

  const stats = useMemo(() => {
    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const endOfTomorrow = new Date(endOfToday.getTime() + 86400000);
    const entries = Object.entries(cards);
    const due = entries.filter(([, c]) => isDue(c, now)).sort((a, b) => +new Date(a[1].due) - +new Date(b[1].due));
    return {
      total: entries.length,
      due: due.map(([k]) => k),
      dueLaterToday: entries.filter(([, c]) => !isDue(c, now) && isDue(c, endOfToday)).length,
      dueTomorrow: entries.filter(([, c]) => !isDue(c, endOfToday) && isDue(c, endOfTomorrow)).length,
      fresh: entries.filter(([, c]) => c.state === State.New).length,
      learning: entries.filter(([, c]) => c.state === State.Learning || c.state === State.Relearning).length,
      mature: entries.filter(([, c]) => c.state === State.Review && c.stability >= 21).length,
      young: entries.filter(([, c]) => c.state === State.Review && c.stability < 21).length,
    };
  }, [cards]);

  if (activeSession) {
    return (
      <ReviewSession
        ids={activeSession.ids}
        title={activeSession.title}
        onExit={() => {
          setSession(null);
          if (khoParam) {
            setKhoDismissed(true);
            router.replace("/on-tap/");
          }
        }}
      />
    );
  }

  const startDeck = (d: CustomDeck) => {
    const ids = d.cards.map((c) => `d:${d.id}:${c.id}`);
    ids.forEach((id) => addToReview(id));
    const now = new Date();
    const st = useProgress.getState().cards;
    const due = ids.filter((id) => !st[id] || isDue(st[id], now));
    setSession({ ids: due.length ? due : ids, title: d.name });
  };

  const exportDeck = (d: CustomDeck) => {
    const payload = buildDeckExport(d);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nopochin-deck-${d.name.replace(/[^\p{L}\p{N}-]+/gu, "-").slice(0, 32) || d.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleImportDeck = async (file: File) => {
    try {
      const parsed = parseCustomDeckImport(JSON.parse(await file.text()));
      if (!parsed) {
        setDeckNotice("Tệp không phải bộ thẻ NopoChin (.json) hợp lệ.");
        return;
      }
      const id = `dk-${Date.now().toString(36)}`;
      upsertDeck({ id, name: parsed.name, createdAt: new Date().toISOString(), cards: parsed.cards });
      setDeckNotice(`✓ Đã nhập bộ thẻ “${parsed.name}” (${parsed.cards.length} thẻ).`);
    } catch {
      setDeckNotice("Không đọc được tệp JSON bộ thẻ.");
    }
  };

  const startCram = () => {
    const cramIds = pickCramCards(cards, 20);
    if (cramIds.length) setSession({ ids: cramIds, title: `Ôn tăng cường (${cramIds.length} thẻ)` });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 space-y-8 overflow-x-clip">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Ôn tập thông minh · FSRS</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Ôn tập</h1>
        <p className="text-muted mt-2 max-w-2xl">Thuật toán FSRS tính thời điểm bạn sắp quên từng từ và nhắc ôn đúng lúc đó. Mỗi ngày dành 10 phút ôn thẻ đến hạn là cách nhớ lâu hiệu quả nhất.</p>
      </div>

      <section className="rounded-[28px] bg-primary text-on-primary pattern-cloud p-5 sm:p-6 md:p-8 grid md:grid-cols-[1fr_auto] gap-5 items-center">
        <div className="min-w-0">
          <div className="text-sm text-on-primary/70">Thẻ đến hạn hôm nay</div>
          <div className="text-6xl font-extrabold text-gold tabular-nums">{mounted ? stats.due.length : "–"}</div>
          <div className="text-sm text-on-primary/80 mt-1">
            {mounted ? (
              <>
                Đã ôn hôm nay: <b>{reviewsByDay[todayKey()] ?? 0}</b> thẻ
                {stats.dueLaterToday > 0 && <> · Chờ ôn lại hôm nay: <b>{stats.dueLaterToday}</b> thẻ</>}
                {" "}· Ngày mai: <b>{stats.dueTomorrow}</b> thẻ
              </>
            ) : "\u00a0"}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            disabled={!mounted || !stats.due.length}
            onClick={() => setSession({ ids: stats.due.slice(0, 50), title: "Ôn thẻ đến hạn" })}
            className="btn btn-gold !px-6 !py-3"
          >
            <Play size={18} /> Ôn ngay {mounted && stats.due.length > 50 ? "(50 thẻ)" : ""}
          </button>
          {mounted && stats.total > 0 && (
            <button
              type="button"
              data-testid="cram-review-btn"
              onClick={startCram}
              className="btn border border-white/25 text-on-primary hover:bg-white/10 !px-5 !py-3 text-sm"
            >
              <Zap size={16} className="text-gold" /> Ôn tăng cường ({Math.min(20, stats.total)})
            </button>
          )}
        </div>
      </section>

      {mounted && stats.total === 0 ? (
        <div className="card p-6 text-center text-muted min-h-[76px]">
          Chưa có thẻ nào. Hãy học một bài trong <Link href="/lo-trinh/" className="text-primary font-semibold">Lộ trình</Link>, bấm <b>+ Ôn tập</b> trong từ điển/bài đọc, hoặc tạo bộ thẻ riêng bên dưới.
        </div>
      ) : !mounted ? (
        <div className="card p-6 min-h-[76px] animate-pulse bg-bg-soft/40" aria-hidden />
      ) : null}

      <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          [Layers, "Tổng số thẻ", stats.total, "text-ink"],
          [Sprout, "Thẻ mới", stats.fresh, "text-gold"],
          [Clock, "Đang học", stats.learning, "text-danger"],
          [Brain, "Đang nhớ", stats.young, "text-primary"],
          [Trees, "Nhớ lâu (≥21 ngày)", stats.mature, "text-jade"],
        ].map(([Icon, label, val, cls]) => {
          const I = Icon as typeof Layers;
          return (
            <div key={label as string} className="card p-4">
              <I size={18} className={cls as string} />
              <div className="text-2xl font-extrabold mt-2 tabular-nums">{mounted ? (val as number) : "–"}</div>
              <div className="text-xs text-muted">{label as string}</div>
            </div>
          );
        })}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-2xl font-extrabold">Bộ thẻ của bạn</h2>
            <p className="text-sm text-muted">Tạo bộ thẻ từ giáo trình riêng: nhập tay, dán từ Word/Excel hoặc nhập/xuất file JSON.</p>
          </div>
          <div className="w-full sm:w-auto flex flex-wrap gap-2">
            <button type="button" onClick={() => importRef.current?.click()} className="btn btn-ghost !px-3 !py-2 text-xs sm:text-sm">
              <Upload size={15} /> Nhập JSON
            </button>
            <button type="button" onClick={() => setEditing("new")} className="btn btn-primary !px-3.5 !py-2 text-xs sm:text-sm"><Plus size={16} /> Tạo bộ thẻ</button>
          </div>
        </div>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          data-testid="deck-import-input"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportDeck(f);
            e.target.value = "";
          }}
        />
        {deckNotice && (
          <div
            role={deckNotice.startsWith("✓") ? "status" : "alert"}
            className={`text-xs font-semibold ${deckNotice.startsWith("✓") ? "text-jade" : "text-danger"}`}
          >
            {deckNotice}
          </div>
        )}
        {mounted && decks.length === 0 && (
          <div className="card p-6 border-dashed text-center text-sm text-muted">
            <BookCopy className="mx-auto mb-2 text-muted" />
            Chưa có bộ thẻ nào. Ví dụ: “Từ vựng giáo trình Hán ngữ 1”, “Từ mới phim Trung”, “Tiếng Trung công xưởng”…
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>*]:min-w-0">
          {mounted && decks.map((d) => {
            const now = new Date();
            const due = d.cards.filter((c) => { const s = cards[`d:${d.id}:${c.id}`]; return !s || isDue(s, now); }).length;
            return (
              <div key={d.id} className="card p-4 flex flex-col gap-3 min-w-0 overflow-hidden">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold truncate">{d.name}</div>
                    <div className="text-xs text-muted">{d.cards.length} thẻ · {due} cần học</div>
                  </div>
                  <div className="flex gap-0.5 shrink-0">
                    <button type="button" onClick={() => exportDeck(d)} className="p-1.5 rounded-lg hover:bg-bg-soft" aria-label={`Xuất JSON bộ thẻ ${d.name}`} title="Xuất file JSON để chia sẻ"><Download size={15} /></button>
                    <button type="button" onClick={() => setEditing(d)} className="p-1.5 rounded-lg hover:bg-bg-soft" aria-label={`Sửa bộ thẻ ${d.name}`}><Pencil size={15} /></button>
                    <button type="button" onClick={() => { if (confirm(`Xóa bộ thẻ “${d.name}”?`)) deleteDeck(d.id); }} className="p-1.5 rounded-lg hover:bg-danger-soft text-danger" aria-label={`Xóa bộ thẻ ${d.name}`}><Trash2 size={15} /></button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 min-w-0">
                  {d.cards.slice(0, 8).map((c) => <span key={c.id} className="han-sans text-xs px-1.5 py-0.5 rounded bg-bg border border-border max-w-full truncate">{c.front}</span>)}
                </div>
                <button disabled={!d.cards.length} onClick={() => startDeck(d)} className="btn btn-ghost mt-auto w-full justify-center"><Play size={15} /> Học bộ thẻ</button>
              </div>
            );
          })}
        </div>
      </section>

      {mounted && savedList.length > 0 && (
        <section className="space-y-4" data-testid="saved-words-section">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold flex items-center gap-2">
                <Bookmark size={20} className="text-primary" /> Từ đã lưu ({savedList.length})
              </h2>
              <p className="text-sm text-muted">Các từ & mẫu câu bạn bấm lưu từ Đề cương, Từ điển, Bài đọc hoặc Giao tiếp.</p>
            </div>
            <button
              type="button"
              onClick={() => setSession({ ids: savedList.map((w) => w.id), title: "Ôn từ đã lưu" })}
              className="btn btn-primary shrink-0"
            >
              <Play size={15} /> Ôn từ đã lưu
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 [&>*]:min-w-0">
            {savedList.map((w) => (
              <div key={w.id} className="card p-3 flex items-center justify-between gap-2.5 min-w-0 overflow-hidden">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="han text-xl font-bold truncate shrink-0 max-w-[60%]">{trad ? (w.tr ?? dzh(w.hz)) : w.hz}</span>
                    {w.py && <span className="text-xs text-muted truncate min-w-0">{w.py}</span>}
                  </div>
                  <div className="text-xs text-muted truncate">{w.vi}</div>
                </div>
                <button
                  type="button"
                  onClick={() => removeSavedWord(w.id)}
                  aria-label={`Gỡ từ đã lưu ${w.hz}`}
                  title="Gỡ khỏi danh sách lưu & kho ôn tập"
                  className="p-1.5 rounded-lg hover:bg-danger-soft text-danger shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {editing && <DeckEditor deck={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
