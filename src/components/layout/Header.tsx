"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Sparkles } from "lucide-react";
import { Logo } from "./Logo";
import { NAV, isActive } from "./nav";
import { SettingsPopover } from "./SettingsPopover";
import { AccountButton } from "@/components/auth/AccountButton";
import { useProgress, computeStreak } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";

export function Header() {
  const pathname = usePathname();
  const mounted = useMounted();
  const xp = useProgress((s) => s.xp);
  const xpByDay = useProgress((s) => s.xpByDay);
  const streak = mounted ? computeStreak(xpByDay) : 0;

  return (
    <header className="sticky top-0 z-40 bg-bg/85 backdrop-blur border-b border-border/70">
      <div className="mx-auto max-w-6xl px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <Logo />
        <nav className="hidden lg:flex items-center gap-1" aria-label="Điều hướng chính">
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`relative px-3 py-2 text-sm font-semibold rounded-full transition-colors ${active ? "text-primary" : "text-muted hover:text-ink"}`}
              >
                {n.label}
                {active && <span className="absolute left-3 right-3 -bottom-[13px] h-[3px] rounded-full bg-gold" />}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <span className="pill !px-2 sm:!px-3 bg-gold-soft text-ink whitespace-nowrap" title="Chuỗi ngày học liên tiếp">
            <Flame size={14} className={streak > 0 ? "text-primary" : "text-muted"} />
            {mounted ? streak : "–"}
          </span>
          <Link href="/thong-ke" className="pill !px-2 sm:!px-3 bg-primary-soft text-primary whitespace-nowrap" title="Tổng điểm kinh nghiệm — xem thống kê">
            <Sparkles size={14} />
            <span>{mounted ? xp : "–"}<span className="sr-only sm:not-sr-only"> XP</span></span>
          </Link>
          <AccountButton />
          <SettingsPopover />
        </div>
      </div>
    </header>
  );
}
