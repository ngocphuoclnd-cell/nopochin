"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Moon, Sparkles, Sun } from "lucide-react";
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
  const theme = useProgress((s) => s.settings.theme);
  const setSettings = useProgress((s) => s.setSettings);
  const streak = mounted ? computeStreak(xpByDay) : 0;
  const isDark =
    mounted &&
    (theme === "dark" ||
      (theme === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches));

  const toggleTheme = () => {
    const currentlyDark =
      document.documentElement.dataset.theme === "dark" ||
      theme === "dark" ||
      (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    setSettings({ theme: currentlyDark ? "light" : "dark" });
  };

  return (
    <header className="sticky top-0 z-[45] bg-bg/95 backdrop-blur border-b border-border/80">
      <div className="mx-auto max-w-7xl px-1.5 sm:px-4 xl:px-5 min-h-16 flex items-center justify-between gap-1 sm:gap-2 xl:gap-5">
        <Logo />
        <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 min-w-0" aria-label="Điều hướng chính">
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`relative px-1.5 xl:px-2.5 py-2 text-[13px] xl:text-sm font-semibold rounded-full whitespace-nowrap shrink-0 transition-colors ${active ? "text-primary" : "text-muted hover:text-ink"}`}
              >
                {n.label}
                {active && <span className="absolute left-2 right-2 xl:left-2.5 xl:right-2.5 -bottom-[13px] h-[3px] rounded-full bg-gold" />}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-1 sm:gap-1.5 xl:gap-2 ml-0.5 xl:ml-3 min-w-0 flex-wrap justify-end lg:flex-nowrap lg:shrink-0">
          <span className="pill !px-1.5 !py-0.5 !text-[11px] sm:!px-2 sm:!py-1 sm:!text-xs xl:!px-3 bg-gold-soft text-ink whitespace-nowrap" title="Chuỗi ngày học liên tiếp">
            <Flame size={13} className={streak > 0 ? "text-primary" : "text-muted"} />
            {mounted ? streak : "–"}
          </span>
          <Link href="/thong-ke" className="pill !px-1.5 !py-0.5 !text-[11px] sm:!px-2 sm:!py-1 sm:!text-xs xl:!px-3 bg-primary-soft text-primary whitespace-nowrap" title="Tổng điểm kinh nghiệm — xem thống kê">
            <Sparkles size={13} />
            <span>{mounted ? xp : "–"}<span className="sr-only xl:not-sr-only"> XP</span></span>
          </Link>
          <AccountButton />
          <button
            type="button"
            data-testid="theme-toggle"
            onClick={toggleTheme}
            aria-label={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
            title={isDark ? "Đang bật Giao diện Tối — bấm để chuyển Sáng" : "Đang bật Giao diện Sáng — bấm để chuyển Tối"}
            className="w-7 h-7 sm:w-9 sm:h-9 grid place-items-center rounded-full border border-border bg-surface hover:bg-bg-soft transition shrink-0"
          >
            {isDark ? <Sun size={15} className="text-gold" /> : <Moon size={15} />}
          </button>
          <SettingsPopover />
        </div>
      </div>
    </header>
  );
}
