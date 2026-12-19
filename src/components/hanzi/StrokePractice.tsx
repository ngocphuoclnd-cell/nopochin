"use client";
import { useEffect, useRef, useState } from "react";
import { X, RotateCcw, Play, Eye } from "lucide-react";
import { useProgress } from "@/store/progress";

interface Props { chars: string; onClose?: () => void; size?: number; inline?: boolean }

/** Luyện viết chữ Hán với Hanzi Writer: xem animation, viết theo nét mờ, tự kiểm tra */
export function StrokePractice({ chars, onClose, size = 260, inline = false }: Props) {
  const list = [...new Set([...chars].filter((c) => /\p{Script=Han}/u.test(c)))];
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<"watch" | "quiz">("watch");
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const writerRef = useRef<any>(null);
  const theme = useProgress((s) => s.settings.theme);
  const ch = list[idx];

  useEffect(() => {
    let cancelled = false;
    if (!ref.current || !ch) return;
    ref.current.innerHTML = "";
    setMsg("");
    import("hanzi-writer").then(({ default: HanziWriter }) => {
      if (cancelled || !ref.current) return;
      const css = getComputedStyle(document.documentElement);
      const isDark =
        theme === "dark" ||
        (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      const writer = HanziWriter.create(ref.current, ch, {
        width: size,
        height: size,
        padding: 10,
        showOutline: true,
        strokeColor: isDark
          ? css.getPropertyValue("--ink").trim() || "#f5efe6"
          : css.getPropertyValue("--primary").trim() || "#8e1f2b",
        radicalColor: css.getPropertyValue("--gold").trim() || "#c9a54a",
        outlineColor: css.getPropertyValue("--border").trim() || "#ddd",
        drawingColor: isDark
          ? css.getPropertyValue("--jade").trim() || "#58ccb6"
          : css.getPropertyValue("--ink").trim() || "#333",
        highlightColor: isDark
          ? css.getPropertyValue("--primary-fg").trim() || "#f68a94"
          : css.getPropertyValue("--jade").trim() || "#3e8e7e",
        strokeAnimationSpeed: 1.2,
        delayBetweenStrokes: 180,
        onLoadCharDataError: () => setMsg("Chưa có dữ liệu nét cho chữ này."),
      });
      writerRef.current = writer;
      if (mode === "watch") writer.animateCharacter();
      else {
        writer.quiz({
          onMistake: () => setMsg("Sai nét — thử lại theo gợi ý nhé"),
          onCorrectStroke: (d: { strokesRemaining: number }) => setMsg(d.strokesRemaining ? `Đúng! Còn ${d.strokesRemaining} nét` : ""),
          onComplete: (d: { totalMistakes: number }) => setMsg(d.totalMistakes === 0 ? "Tuyệt vời! Không sai nét nào 🎉" : `Hoàn thành · sai ${d.totalMistakes} lần`),
        });
      }
    });
    return () => { cancelled = true; };
  }, [ch, mode, size, theme]);

  if (!list.length) return null;

  const body = (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-1.5 max-w-sm">
        {list.map((c, i) => (
          <button key={c + i} onClick={() => setIdx(i)} className={`han-sans w-9 h-9 rounded-lg border text-lg ${i === idx ? "bg-primary text-on-primary border-primary" : "bg-bg border-border"}`}>{c}</button>
        ))}
      </div>
      <div className="relative rounded-2xl border border-border bg-surface" style={{ width: size, height: size }}>
        <svg className="absolute inset-0 pointer-events-none" width={size} height={size} aria-hidden>
          <g stroke="var(--border)" strokeDasharray="4 4">
            <line x1="0" y1="0" x2={size} y2={size} /><line x1={size} y1="0" x2="0" y2={size} />
            <line x1={size / 2} y1="0" x2={size / 2} y2={size} /><line x1="0" y1={size / 2} x2={size} y2={size / 2} />
          </g>
        </svg>
        <div ref={ref} className="relative" />
      </div>
      <div className="text-sm min-h-5 text-muted">{msg}</div>
      <div className="flex gap-2">
        <button onClick={() => { setMode("watch"); writerRef.current?.animateCharacter(); }} className={`btn !py-2 ${mode === "watch" ? "btn-primary" : "btn-ghost"}`}><Play size={15} /> Xem nét</button>
        <button onClick={() => setMode("quiz")} className={`btn !py-2 ${mode === "quiz" ? "btn-primary" : "btn-ghost"}`}><Eye size={15} /> Tự viết</button>
        <button onClick={() => { const m = mode; setMode(m === "watch" ? "quiz" : "watch"); setTimeout(() => setMode(m), 0); }} className="btn btn-ghost !py-2" aria-label="Làm lại"><RotateCcw size={15} /></button>
      </div>
    </div>
  );

  if (inline) return body;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Luyện viết chữ" className="card p-5 shadow-2xl animate-pop relative" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-3 top-3" aria-label="Đóng"><X size={18} /></button>
        <div className="font-bold mb-3">Luyện viết chữ</div>
        {body}
      </div>
    </div>
  );
}
