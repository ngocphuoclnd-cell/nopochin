"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Maximize2, Minimize2, NotebookPen, X } from "lucide-react";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

/** Nút nổi: chế độ Zen (ẩn thanh điều hướng) và Sổ tay ghi chú */
export function FloatingTools() {
  const [zen, setZen] = useState(false);
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  const notebook = useProgress((s) => s.notebook);
  const setNotebook = useProgress((s) => s.setNotebook);

  const pathname = usePathname();
  // chỉ hiện ở các trang học để không che nội dung, luôn ẩn trên trang in (/in/*)
  const show = !pathname.startsWith("/in") && /\/(hoc|bai-tap|vuot-cap|on-tap|doc|giao-tiep|ngu-phap|shadowing|luyen-viet|tu-dong-nghia|tro-ly-ai)(\/|$)/.test(pathname);

  useEffect(() => {
    document.body.classList.toggle("zen", zen && show);
  }, [zen, show]);

  useEffect(() => {
    if (!open && !zen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (open) setOpen(false);
        else if (zen) setZen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, zen]);

  if (!show) return null;

  return (
    <>
      <div className="hidden lg:flex print:!hidden fixed lg:bottom-4 lg:right-4 z-40 gap-2">
        <button
          onClick={() => {
            setZen((z) => {
              if (!z) setOpen(false);
              return !z;
            });
          }}
          className="btn btn-ghost !bg-surface !px-2.5 !py-2 shadow-sm text-xs"
          title="Chế độ tập trung (Esc để thoát)"
        >
          {zen ? <Minimize2 size={14} /> : <Maximize2 size={14} />} <span className="hidden md:inline">Zen</span>
        </button>
        <button onClick={() => setOpen((o) => !o)} className="btn btn-ghost !bg-surface !px-2.5 !py-2 shadow-sm text-xs hide-in-zen" title="Sổ tay ghi chú">
          <NotebookPen size={14} /> <span className="hidden md:inline">Sổ tay</span>
        </button>
      </div>
      {open && mounted && (
        <div className="fixed right-4 bottom-16 z-50 w-[min(92vw,340px)] card !bg-surface shadow-2xl p-3 animate-pop">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-sm">✎ Sổ tay của bạn</div>
            <button onClick={() => setOpen(false)} aria-label="Đóng"><X size={16} /></button>
          </div>
          <textarea
            value={notebook}
            onChange={(e) => setNotebook(e.target.value)}
            placeholder="Ghi chú từ mới, mẹo nhớ, câu hay…"
            className="w-full h-56 resize-none rounded-xl border border-border bg-bg p-3 text-sm outline-none focus:border-primary han-sans"
          />
          <div className="text-[11px] text-muted mt-1">Tự động lưu trên trình duyệt.</div>
        </div>
      )}
    </>
  );
}
