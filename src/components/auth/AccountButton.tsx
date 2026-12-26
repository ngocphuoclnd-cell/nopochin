"use client";
import { User, Cloud, Loader2, WifiOff, AlertTriangle } from "lucide-react";
import { useAuth } from "@/store/auth";
import { useMounted } from "@/lib/useMounted";

export function AccountButton() {
  const mounted = useMounted();
  const configured = useAuth((s) => s.configured);
  const user = useAuth((s) => s.user);
  const syncStatus = useAuth((s) => s.syncStatus);
  const setModalOpen = useAuth((s) => s.setModalOpen);

  if (!mounted || !configured) return null;

  if (!user) {
    return (
      <button
        onClick={() => setModalOpen(true)}
        aria-label="Đăng nhập đồng bộ"
        title="Đăng nhập để đồng bộ tiến độ giữa máy tính và điện thoại"
        className="w-7 h-7 sm:w-auto sm:h-9 sm:px-3 lg:w-9 lg:px-0 xl:w-auto xl:px-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-surface hover:bg-bg-soft text-xs font-bold transition shrink-0"
      >
        <User size={14} className="text-primary" />
        <span className="hidden sm:inline lg:sr-only xl:not-sr-only">Đăng nhập</span>
      </button>
    );
  }

  const initial = (user.name || user.email || "U").trim().charAt(0).toUpperCase();
  const dotColor =
    syncStatus === "synced"
      ? "bg-jade"
      : syncStatus === "syncing"
        ? "bg-gold"
        : syncStatus === "error"
          ? "bg-danger"
          : "bg-muted";

  return (
    <button
      onClick={() => setModalOpen(true)}
      aria-label="Tài khoản & trạng thái đồng bộ"
      title={
        syncStatus === "synced"
          ? `Đã đồng bộ (${user.email ?? ""})`
          : syncStatus === "syncing"
            ? "Đang đồng bộ…"
            : syncStatus === "offline"
              ? "Đang offline — chờ mạng để đồng bộ"
              : `Tài khoản ${user.email ?? ""}`
      }
      className="relative w-7 h-7 sm:w-auto sm:h-9 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-surface hover:bg-bg-soft text-xs font-bold transition shrink-0"
    >
      <span className="w-5 h-5 rounded-full bg-primary text-gold text-[11px] font-extrabold grid place-items-center">
        {initial}
      </span>
      <span className="hidden xl:inline max-w-[110px] truncate">{user.name ?? user.email?.split("@")[0]}</span>
      {syncStatus === "syncing" ? (
        <Loader2 size={13} className="animate-spin text-gold hidden sm:inline" />
      ) : syncStatus === "offline" ? (
        <WifiOff size={13} className="text-muted hidden sm:inline" />
      ) : syncStatus === "error" ? (
        <AlertTriangle size={13} className="text-danger hidden sm:inline" />
      ) : (
        <Cloud size={13} className="text-jade hidden sm:inline" />
      )}
      <span className={`sm:hidden absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-surface ${dotColor}`} />
    </button>
  );
}
