"use client";
import { useProgress } from "@/store/progress";
import { syllablesWithTones } from "@/lib/pinyin";
import { displayZh, toTraditional } from "@/lib/trad";
import type { Word } from "@/lib/types";

export function useHz() {
  const trad = useProgress((s) => s.settings.traditional);
  return (w: Pick<Word, "hz" | "tr">) => (trad ? (w.tr ?? toTraditional(w.hz)) : w.hz);
}

export function useDisplayZh() {
  const trad = useProgress((s) => s.settings.traditional);
  return (text: string) => displayZh(text, trad);
}

/** Chữ Hán tô màu theo thanh điệu của từng âm tiết */
export function ToneHanzi({ hz, py, className = "", colored }: { hz: string; py: string; className?: string; colored?: boolean }) {
  const toneColors = useProgress((s) => s.settings.toneColors);
  const on = colored ?? toneColors;
  const chars = [...hz];
  const syl = syllablesWithTones(py);
  if (!on || syl.length !== chars.length) return <span className={className}>{hz}</span>;
  return (
    <span className={className}>
      {chars.map((c, i) => (
        <span key={i} className={`t${syl[i].t}`}>{c}</span>
      ))}
    </span>
  );
}

/** Pinyin tô màu theo thanh */
export function TonePinyin({ py, className = "", colored }: { py: string; className?: string; colored?: boolean }) {
  const toneColors = useProgress((s) => s.settings.toneColors);
  const on = colored ?? toneColors;
  if (!on) return <span className={className}>{py}</span>;
  return (
    <span className={className}>
      {syllablesWithTones(py).map((s, i) => (
        <span key={i} className={`t${s.t}`}>{s.s}{i < py.split(/\s+/).length - 1 ? " " : ""}</span>
      ))}
    </span>
  );
}
