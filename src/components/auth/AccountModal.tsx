"use client";
import { useEffect, useRef, useState } from "react";
import { X, Cloud, RefreshCw, LogOut, Trash2, Mail, KeyRound, ShieldCheck, Loader2, WifiOff, Check, AlertTriangle } from "lucide-react";
import { useAuth } from "@/store/auth";
import { useProgress } from "@/store/progress";
import { useFocusTrap } from "@/lib/useFocusTrap";

type Tab = "signin" | "signup" | "otp";

const ENABLE_GITHUB_OAUTH = process.env.NEXT_PUBLIC_SUPABASE_OAUTH_GITHUB === "1";
const ENABLE_GOOGLE_OAUTH = process.env.NEXT_PUBLIC_SUPABASE_OAUTH_GOOGLE === "1";

export function AccountModal() {
  const open = useAuth((s) => s.modalOpen);
  return open ? <AccountDialog /> : null;
}

function AccountDialog() {
  const setOpen = useAuth((s) => s.setModalOpen);
  const configured = useAuth((s) => s.configured);
  const user = useAuth((s) => s.user);
  const syncStatus = useAuth((s) => s.syncStatus);
  const lastSyncedAt = useAuth((s) => s.lastSyncedAt);
  const syncError = useAuth((s) => s.errorMsg);
  const signInWithPassword = useAuth((s) => s.signInWithPassword);
  const signUpWithPassword = useAuth((s) => s.signUpWithPassword);
  const sendEmailOtp = useAuth((s) => s.sendEmailOtp);
  const verifyEmailOtp = useAuth((s) => s.verifyEmailOtp);
  const signInWithOAuth = useAuth((s) => s.signInWithOAuth);
  const syncNow = useAuth((s) => s.syncNow);
  const signOut = useAuth((s) => s.signOut);
  const deleteCloudData = useAuth((s) => s.deleteCloudData);

  const xp = useProgress((s) => s.xp);
  const cardCount = useProgress((s) => Object.keys(s.cards).length);
  const passedCount = useProgress((s) => Object.values(s.lessons).filter((l) => l.passed).length);

  const [tab, setTab] = useState<Tab>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [wipeLocal, setWipeLocal] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(true, dialogRef);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const switchTab = (next: Tab) => {
    setTab(next);
    setOtpSent(false);
    setOtpCode("");
    setMsg(null);
  };

  const onSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setMsg(null);
    if (tab === "signin") {
      const r = await signInWithPassword(email, password);
      setBusy(false);
      if (!r.ok) setMsg({ type: "err", text: r.error ?? "Đăng nhập thất bại." });
      else {
        setPassword("");
        setOpen(false);
      }
    } else {
      const r = await signUpWithPassword(email, password);
      setBusy(false);
      if (!r.ok) {
        setMsg({ type: "err", text: r.error ?? "Không tạo được tài khoản." });
      } else if (r.needsOtp) {
        setTab("otp");
        setOtpSent(true);
        setMsg({
          type: "ok",
          text: "Đã gửi email xác nhận! Bạn có thể bấm link trong hộp thư hoặc nhập mã xác nhận (nếu có trong email) vào ô bên dưới.",
        });
      } else {
        setPassword("");
        setOpen(false);
      }
    }
  };

  const onSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await sendEmailOtp(email);
    setBusy(false);
    if (!r.ok) setMsg({ type: "err", text: r.error ?? "Không gửi được mã." });
    else {
      setOtpSent(true);
      setMsg({ type: "ok", text: "Đã gửi mã/link đăng nhập tới email của bạn. Kiểm tra hộp thư đến (hoặc Spam)." });
    }
  };

  const onVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !otpCode.trim()) return;
    setBusy(true);
    setMsg(null);
    const r = await verifyEmailOtp(email, otpCode);
    setBusy(false);
    if (!r.ok) setMsg({ type: "err", text: r.error ?? "Mã xác nhận không hợp lệ." });
    else {
      setOtpCode("");
      setOtpSent(false);
      setOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3"
      onClick={() => setOpen(false)}
      onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Tài khoản & Đồng bộ"
        className="card !bg-surface w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl p-5 space-y-4 animate-pop outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-primary text-gold grid place-items-center shrink-0">
              <Cloud size={18} />
            </span>
            <div>
              <div className="font-extrabold text-lg leading-tight">Đồng bộ đa thiết bị</div>
              <div className="text-xs text-muted">Học trên máy tính, ôn tiếp trên điện thoại</div>
            </div>
          </div>
          <button onClick={() => setOpen(false)} aria-label="Đóng hộp thoại tài khoản" className="w-8 h-8 rounded-full hover:bg-bg-soft grid place-items-center">
            <X size={18} />
          </button>
        </div>

        {!configured ? (
          <div className="rounded-2xl bg-bg-soft p-4 text-sm text-muted space-y-2">
            <p>Máy chủ đồng bộ đám mây chưa được bật trên môi trường này.</p>
            <p>Tiến độ của bạn vẫn đang được lưu an toàn trên trình duyệt và có thể sao lưu ra file JSON trong mục Cài đặt.</p>
          </div>
        ) : user ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-bg p-4 space-y-2 border border-border">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">Tài khoản đang kết nối</div>
              <div className="font-extrabold truncate" data-testid="auth-user-email">{user.email ?? user.name ?? user.id}</div>
              <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                {syncStatus === "syncing" && (
                  <span className="pill bg-gold-soft text-ink"><Loader2 size={12} className="animate-spin" /> Đang đồng bộ…</span>
                )}
                {syncStatus === "synced" && (
                  <span className="pill bg-jade-soft text-jade" data-testid="sync-badge-synced"><Check size={12} /> Đã đồng bộ</span>
                )}
                {syncStatus === "offline" && (
                  <span className="pill bg-gold-soft text-ink"><WifiOff size={12} /> Chờ kết nối mạng</span>
                )}
                {syncStatus === "error" && (
                  <span className="pill bg-danger-soft text-danger"><AlertTriangle size={12} /> Lỗi đồng bộ</span>
                )}
                {lastSyncedAt && (
                  <span className="text-muted">Lúc {new Date(lastSyncedAt).toLocaleTimeString("vi-VN")}</span>
                )}
              </div>
              {syncError && <div className="text-xs text-danger pt-1">{syncError}</div>}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-bg-soft p-2.5">
                <div className="text-base font-extrabold text-primary tabular-nums">{xp}</div>
                <div className="text-muted">Tổng XP</div>
              </div>
              <div className="rounded-xl bg-bg-soft p-2.5">
                <div className="text-base font-extrabold text-jade tabular-nums">{passedCount}</div>
                <div className="text-muted">Mục đã đạt</div>
              </div>
              <div className="rounded-xl bg-bg-soft p-2.5">
                <div className="text-base font-extrabold tabular-nums">{cardCount}</div>
                <div className="text-muted">Thẻ FSRS</div>
              </div>
            </div>

            <button
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                const ok = await syncNow();
                setBusy(false);
                setMsg(ok ? { type: "ok", text: "✓ Đã đồng bộ tiến độ mới nhất." } : null);
              }}
              disabled={busy || syncStatus === "syncing"}
              className="btn btn-primary w-full justify-center"
            >
              <RefreshCw size={15} className={syncStatus === "syncing" ? "animate-spin" : ""} /> Đồng bộ ngay
            </button>

            {msg && (
              <div className={`text-xs rounded-xl p-2.5 ${msg.type === "ok" ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>
                {msg.text}
              </div>
            )}

            <div className="border-t border-border pt-3 space-y-2.5">
              <label className="flex items-start gap-2 text-xs text-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={wipeLocal}
                  onChange={(e) => setWipeLocal(e.target.checked)}
                  className="mt-0.5 accent-[var(--primary)]"
                />
                <span>Xóa tiến độ trên trình duyệt này sau khi đăng xuất (nên bật nếu bạn đang dùng máy công cộng).</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setMsg(null);
                    try {
                      await signOut({ wipeLocal });
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="btn btn-ghost justify-center text-xs"
                >
                  <LogOut size={14} /> Đăng xuất
                </button>
                <button
                  onClick={async () => {
                    if (!confirm("Xóa bản sao tiến độ trên đám mây? (Dữ liệu trên máy hiện tại vẫn được giữ nguyên).")) return;
                    setBusy(true);
                    const r = await deleteCloudData();
                    setBusy(false);
                    setMsg(r.ok ? { type: "ok", text: "Đã xóa bản lưu trên đám mây." } : { type: "err", text: r.error ?? "Không xóa được." });
                  }}
                  disabled={busy}
                  className="btn btn-ghost justify-center text-xs !text-danger"
                >
                  <Trash2 size={14} /> Xóa bản lưu mây
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-bg-soft text-xs font-semibold">
              {([
                ["signin", "Đăng nhập"],
                ["signup", "Tạo tài khoản"],
                ["otp", "Mã OTP Email"],
              ] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => switchTab(k)}
                  className={`rounded-full py-1.5 px-2 transition ${tab === k ? "bg-primary text-on-primary shadow-sm" : "text-muted hover:text-ink"}`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(ENABLE_GOOGLE_OAUTH || ENABLE_GITHUB_OAUTH) && (
              <div className="grid gap-2">
                {ENABLE_GOOGLE_OAUTH && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => signInWithOAuth("google")}
                    className="btn btn-ghost w-full justify-center"
                  >
                    Tiếp tục với Google
                  </button>
                )}
                {ENABLE_GITHUB_OAUTH && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => signInWithOAuth("github")}
                    className="btn btn-ghost w-full justify-center"
                  >
                    Tiếp tục với GitHub
                  </button>
                )}
              </div>
            )}

            {tab !== "otp" ? (
              <form onSubmit={onSubmitPassword} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted flex items-center gap-1"><Mail size={13} /> Email</label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@example.com"
                    className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted flex items-center gap-1"><KeyRound size={13} /> Mật khẩu</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={tab === "signin" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>
                <button type="submit" disabled={busy} className="btn btn-primary w-full justify-center !py-2.5">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                  {tab === "signin" ? "Đăng nhập & Đồng bộ" : "Tạo tài khoản miễn phí"}
                </button>
              </form>
            ) : !otpSent ? (
              <form onSubmit={onSendOtp} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted flex items-center gap-1"><Mail size={13} /> Email nhận mã đăng nhập</label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@example.com"
                    className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </div>
                <button type="submit" disabled={busy} className="btn btn-primary w-full justify-center !py-2.5">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                  Gửi mã / link đăng nhập
                </button>
              </form>
            ) : (
              <form onSubmit={onVerifyOtp} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted">Nhập mã xác nhận từ email ({email})</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Nhập mã số trong email"
                    className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-center text-lg font-bold tracking-widest outline-none focus:border-primary"
                  />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setOtpSent(false)} className="btn btn-ghost flex-1 justify-center text-xs">
                    Đổi email / Gửi lại
                  </button>
                  <button type="submit" disabled={busy} className="btn btn-primary flex-1 justify-center">
                    {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                    Xác nhận
                  </button>
                </div>
              </form>
            )}

            {msg && (
              <div className={`text-xs rounded-xl p-3 ${msg.type === "ok" ? "bg-jade-soft text-jade" : "bg-danger-soft text-danger"}`}>
                {msg.text}
              </div>
            )}

            <div className="rounded-xl bg-gold-soft/60 p-3 text-xs text-muted flex gap-2 items-start">
              <ShieldCheck size={16} className="text-primary shrink-0 mt-0.5" />
              <span>
                Tiến độ bạn đã học trên trình duyệt này ({xp} XP, {cardCount} thẻ) sẽ được <b>gộp tự động</b> vào tài khoản sau khi đăng nhập, không bị mất.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
