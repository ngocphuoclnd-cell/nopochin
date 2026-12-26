"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Map,
  Layers,
  MessagesSquare,
  Menu,
  BookOpen,
  BookMarked,
  Wrench,
  Library,
  BarChart3,
  NotebookPen,
  X,
  Info,
  GraduationCap,
  Sprout,
  Sparkles,
} from "lucide-react";
import { isActive } from "./nav";
import { useProgress } from "@/store/progress";
import { useFocusTrap } from "@/lib/useFocusTrap";

const ITEMS = [
  { href: "/", label: "Trang chủ", Icon: Home },
  { href: "/lo-trinh", label: "Lộ trình", Icon: Map },
  { href: "/giao-tiep", label: "Giao tiếp", Icon: MessagesSquare },
  { href: "/on-tap", label: "Ôn tập", Icon: Layers },
];

const MORE = [
  { href: "/lo-trinh/nhap-mon", label: "Nhập môn", Icon: Sprout },
  { href: "/doc", label: "Đọc & Nghe", Icon: BookOpen },
  { href: "/doc/tu-nhap", label: "Đọc Mở", Icon: BookMarked },
  { href: "/cong-cu/tro-ly-ai", label: "Trợ lý AI", Icon: Sparkles },
  { href: "/thi-thu", label: "Thi thử", Icon: GraduationCap },
  { href: "/cong-cu", label: "Công cụ", Icon: Wrench },
  { href: "/thong-ke", label: "Thống kê", Icon: BarChart3 },
  { href: "/hoc-lieu", label: "Học liệu", Icon: Library },
  { href: "/gioi-thieu", label: "Phương pháp", Icon: Info },
];

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const notebook = useProgress((s) => s.notebook);
  const setNotebook = useProgress((s) => s.setNotebook);
  const moreActive = MORE.some((m) => isActive(pathname, m.href));

  useFocusTrap(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (note) setNote(false);
        else setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, note]);

  return (
    <>
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-[1px]" onClick={() => setOpen(false)}>
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="absolute bottom-16 inset-x-2 card !bg-surface p-3 shadow-2xl animate-pop pb-[calc(env(safe-area-inset-bottom)+0.75rem)] outline-none"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Thêm"
          >
            {note ? (
              <div>
                <div className="flex items-center justify-between mb-2"><b>✎ Sổ tay</b><button type="button" onClick={() => setNote(false)} aria-label="Đóng sổ tay"><X size={18} /></button></div>
                <textarea value={notebook} onChange={(e) => setNotebook(e.target.value)} placeholder="Ghi chú từ mới, mẹo nhớ…" className="w-full h-48 rounded-xl border border-border bg-bg p-3 text-sm han-sans outline-none focus:border-primary" />
              </div>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {MORE.map(({ href, label, Icon }) => (
                  <Link key={href} href={href} onClick={() => setOpen(false)} className={`rounded-2xl p-2 flex flex-col items-center justify-center gap-1 text-[11px] text-center font-semibold ${isActive(pathname, href) ? "bg-primary-soft text-primary" : "bg-bg-soft"}`}>
                    <Icon size={18} /> {label}
                  </Link>
                ))}
                <button type="button" onClick={() => setNote(true)} className="rounded-2xl p-2 flex flex-col items-center justify-center gap-1 text-[11px] text-center font-semibold bg-bg-soft"><NotebookPen size={18} /> Sổ tay</button>
              </div>
            )}
          </div>
        </div>
      )}
      <nav className="hide-in-zen lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur border-t border-border pb-[env(safe-area-inset-bottom)]" aria-label="Điều hướng">
        <div className="grid grid-cols-5">
          {ITEMS.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href) && !open;
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${active ? "text-primary" : "text-muted"}`}>
                <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            );
          })}
          <button type="button" onClick={() => { setOpen((o) => !o); setNote(false); }} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${open || moreActive ? "text-primary" : "text-muted"}`} aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
            Thêm
          </button>
        </div>
      </nav>
    </>
  );
}
