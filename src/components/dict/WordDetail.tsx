"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Volume2, Plus, Check, PenLine, BookOpen, Scale, Sparkles } from "lucide-react";
import type { DictHit } from "@/lib/dict";
import { grammarForWord } from "@/lib/crossLinks";
import { synonymsForWord } from "@/lib/synonyms";
import { loadChars } from "@/lib/data";
import { speak } from "@/lib/tts";
import { levelLabel } from "@/lib/levels";
import { useProgress } from "@/store/progress";
import { ToneHanzi, TonePinyin } from "@/components/common/Tone";
import { CharBreakdown } from "@/components/flashcard/CharBreakdown";
import { StrokePractice } from "@/components/hanzi/StrokePractice";

export function useHanViet(hz: string) {
  const [hv, setHv] = useState<string | undefined>();
  useEffect(() => {
    loadChars().then((c) => {
      const parts = [...hz].map((ch) => c[ch]?.hv);
      setHv(parts.every(Boolean) ? parts.join(" ") : undefined);
    }).catch(() => {});
  }, [hz]);
  return hv;
}

export function WordDetail({ hit, compact = false }: { hit: DictHit; compact?: boolean }) {
  const hv = useHanViet(hit.simp);
  const itemId = `s:${hit.simp}|${hit.pn}`;
  const saved = useProgress((s) => !!s.cards[itemId]);
  const addToReview = useProgress((s) => s.addToReview);
  const trad = useProgress((s) => s.settings.traditional);
  const [stroke, setStroke] = useState(false);
  const shown = trad ? hit.trad : hit.simp;

  useEffect(() => {
    if (!stroke) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setStroke(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stroke]);

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <ToneHanzi hz={shown} py={hit.py} className={`han font-bold leading-tight ${compact ? "text-4xl" : "text-5xl"}`} />
          <div className="text-lg"><TonePinyin py={hit.py} /></div>
          {hit.trad !== hit.simp && <div className="text-xs text-muted">{trad ? "Giản thể" : "Phồn thể"}: <span className="han-sans">{trad ? hit.simp : hit.trad}</span></div>}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {hit.lv && <span className="pill bg-primary text-on-primary">{levelLabel(hit.lv)}</span>}
          {hv && <span className="pill bg-gold-soft uppercase">{hv}</span>}
        </div>
      </div>
      <ol className="list-decimal list-inside text-sm space-y-0.5">
        {hit.vi.slice(0, compact ? 4 : 10).map((m, i) => <li key={i}>{m}</li>)}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => speak(hit.simp)} className="btn btn-ghost !py-1.5 !px-3 text-xs"><Volume2 size={14} /> Nghe</button>
        <button
          disabled={saved}
          onClick={() => addToReview(itemId, { id: itemId, hz: hit.simp, tr: hit.trad !== hit.simp ? hit.trad : undefined, py: hit.py, vi: hit.vi.slice(0, 3).join("; "), hv })}
          className="btn btn-ghost !py-1.5 !px-3 text-xs"
        >
          {saved ? <Check size={14} /> : <Plus size={14} />} {saved ? "Đã lưu" : "Ôn tập"}
        </button>
        <button onClick={() => setStroke(true)} className="btn btn-ghost !py-1.5 !px-3 text-xs"><PenLine size={14} /> Viết</button>
        <Link
          href={`/cong-cu/tro-ly-ai/?tab=sentence&target=${encodeURIComponent(hit.simp)}&lv=${hit.lv ?? 3}`}
          className="btn btn-ghost !py-1.5 !px-3 text-xs"
        >
          <Sparkles size={14} className="text-primary" /> Đặt câu AI
        </Link>
      </div>
      {grammarForWord(hit.simp, hit.lv).length > 0 && (
        <div className="rounded-xl bg-primary-soft/35 border border-primary/20 p-2.5 space-y-1.5" data-testid="dict-grammar-links">
          <div className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase flex items-center gap-1">
            <BookOpen size={12} /> Chuyên đề ngữ pháp
          </div>
          <div className="flex flex-wrap gap-1.5">
            {grammarForWord(hit.simp, hit.lv).map((g) => (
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
      {synonymsForWord(hit.simp).length > 0 && (
        <div className="rounded-xl bg-gold-soft/60 border border-gold/40 p-2.5 space-y-1.5" data-testid="dict-synonym-links">
          <div className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase flex items-center gap-1">
            <Scale size={12} /> Phân biệt từ dễ nhầm (近义词)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {synonymsForWord(hit.simp).map((sg) => (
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
      {!compact && (
        <div>
          <div className="text-[11px] font-bold tracking-[0.18em] text-muted uppercase mb-1">Chiết tự</div>
          <CharBreakdown hz={shown} />
        </div>
      )}
      {stroke && <StrokePractice chars={shown} onClose={() => setStroke(false)} />}
    </div>
  );
}
