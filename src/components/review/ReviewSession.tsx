"use client";
import { useEffect, useMemo, useState } from "react";
import { X, PartyPopper } from "lucide-react";
import type { Word } from "@/lib/types";
import { useProgress, withProgressLock } from "@/store/progress";
import { previewIntervals, Rating, newCard, type Grade } from "@/lib/srs";
import { Flashcard } from "@/components/flashcard/Flashcard";
import { FrontToggle } from "@/components/study/FrontToggle";
import { resolveItems } from "./resolve";

export function ReviewSession({ ids, title, onExit }: { ids: string[]; title: string; onExit: () => void }) {
  const [items, setItems] = useState<Map<string, Word> | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [step, setStep] = useState(0);
  const cards = useProgress((s) => s.cards);
  // Keep the version seen at session start, including for not-yet-created deck cards.
  const [expected, setExpected] = useState(() => new Map(ids.map(id => [id, cards[id]])));
  const [skipped, setSkipped] = useState(0);

  const removeFromReview = useProgress((s) => s.removeFromReview);

  useEffect(() => {
    const st = useProgress.getState();
    resolveItems(ids, st.saved, st.decks).then((m) => {
      // Tự động dọn thẻ FSRS mồ côi (vd thẻ trong bộ thẻ đã xóa) để không bao giờ kẹt bộ đếm "thẻ cần ôn"
      for (const id of ids) {
        if (!m.has(id) && st.cards[id]) removeFromReview(id);
      }
      setItems(m);
      setQueue(ids.filter((id) => m.has(id)));
    });
  }, [ids, removeFromReview]);

  const currentId = queue[0];
  const word = currentId ? items?.get(currentId) : undefined;
  const intervals = useMemo(() => (currentId ? previewIntervals(cards[currentId] ?? newCard()) : null), [currentId, cards]);

  const rate = (g: Grade) => withProgressLock((state) => {
    if (!currentId) return;
    const prev = expected.get(currentId);
    const latest = state.cards[currentId];
    if (prev?.reps !== latest?.reps || prev?.due !== latest?.due || prev?.last_review !== latest?.last_review) {
      setQueue(queue.slice(1));
      setSkipped(n => n + 1);
      return;
    }
    state.reviewCard(currentId, g, 1);
    const next = useProgress.getState().cards[currentId];
    setExpected(old => new Map(old).set(currentId, next));
    setStep((s) => s + 1);
    setCounts((c) => ({ ...c, [g]: (c[g] ?? 0) + 1 }));
    const rest = queue.slice(1);
    // "Lại" -> gặp lại trong phiên này
    if (g === Rating.Again) {
      const pos = Math.min(4, rest.length);
      setQueue([...rest.slice(0, pos), currentId, ...rest.slice(pos)]);
    } else {
      setQueue(rest);
      setDone((d) => d + 1);
    }
  });

  const total = items ? ids.filter((id) => items.has(id)).length : ids.length;

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={onExit} className="btn btn-ghost !py-1.5 !px-3 text-xs"><X size={14} /> Thoát</button>
          <div className="text-sm font-semibold text-muted truncate">{title}</div>
        </div>
        <FrontToggle />
      </div>
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-2.5 rounded-full bg-bg-soft overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${total ? ((done + skipped) / total) * 100 : 0}%` }} />
        </div>
        <div className="text-xs font-bold text-muted tabular-nums">{done + skipped}/{total}</div>
      </div>

      {skipped > 0 && <p role="status" className="mb-3 text-muted">Đã bỏ qua {skipped} thẻ được cập nhật hoặc xóa ở phiên khác.</p>}
      {!items ? (
        <div className="h-96 rounded-[28px] bg-bg-soft animate-pulse" />
      ) : word && intervals ? (
        <Flashcard
          key={`${currentId}-${step}`}
          word={word}
          badge={currentId.startsWith("d:") ? "Bộ thẻ riêng" : currentId.startsWith("s:") ? "Từ đã lưu" : undefined}
          rateButtons={[
            { key: "1", label: "Lại", sub: intervals[Rating.Again], className: "bg-danger-soft text-danger", onClick: () => rate(Rating.Again) },
            { key: "2", label: "Khó", sub: intervals[Rating.Hard], className: "bg-gold-soft text-ink", onClick: () => rate(Rating.Hard) },
            { key: "3", label: "Được", sub: intervals[Rating.Good], className: "bg-jade text-white", onClick: () => rate(Rating.Good) },
            { key: "4", label: "Dễ", sub: intervals[Rating.Easy], className: "bg-primary text-on-primary", onClick: () => rate(Rating.Easy) },
          ]}
        />
      ) : (
        <div className="card p-8 text-center animate-pop">
          <PartyPopper className="mx-auto text-gold" size={44} />
          <h2 className="text-2xl font-extrabold mt-3">Hoàn thành phiên ôn tập!</h2>
          <p className="text-muted mt-1">Đã ôn {done} thẻ · +{Object.values(counts).reduce((a, b) => a + b, 0)} XP</p>
          <div className="flex justify-center gap-2 mt-4 text-xs">
            <span className="pill bg-danger-soft text-danger">Lại {counts[Rating.Again] ?? 0}</span>
            <span className="pill bg-gold-soft">Khó {counts[Rating.Hard] ?? 0}</span>
            <span className="pill bg-jade-soft text-jade">Được {counts[Rating.Good] ?? 0}</span>
            <span className="pill bg-primary-soft text-primary">Dễ {counts[Rating.Easy] ?? 0}</span>
          </div>
          <button onClick={onExit} className="btn btn-primary mt-6">Xong</button>
        </div>
      )}
    </div>
  );
}
