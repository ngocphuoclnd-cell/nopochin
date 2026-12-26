"use client";
import { useEffect, useRef, useState } from "react";
import { Settings2, Download, Upload, Trash2, WifiOff, Cloud, Compass } from "lucide-react";
import { useProgress, makeBackup, snapshot, type Settings } from "@/store/progress";
import { useAuth } from "@/store/auth";
import { todayKey } from "@/lib/date";
import { useMounted } from "@/lib/useMounted";

function Seg<T extends string | number | boolean>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 p-1 rounded-full bg-bg-soft" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          onClick={() => onChange(v)}
          className={`rounded-full px-2 py-1 text-xs font-semibold transition ${value === v ? "bg-primary text-on-primary shadow-sm" : "text-muted hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function SettingsPopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const settings = useProgress((s) => s.settings);
  const setSettings = useProgress((s) => s.setSettings);
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setSettings({ [k]: v } as Partial<Settings>);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button aria-label="Cài đặt" onClick={() => setOpen((o) => !o)} className="w-7 h-7 sm:w-9 sm:h-9 grid place-items-center rounded-full border border-border bg-surface hover:bg-bg-soft shrink-0">
        <Settings2 size={15} />
      </button>
      {open && mounted && (
        <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-9.5rem)] lg:max-h-[calc(100dvh-5.5rem)] overflow-y-auto card !bg-surface shadow-2xl p-4 space-y-3 animate-pop z-50">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">Hiển thị</div>
          <Row label="Giao diện"><Seg value={settings.theme} onChange={set("theme")} options={[["light", "Sáng"], ["dark", "Tối"], ["system", "Theo máy"]]} /></Row>
          <Row label="Cỡ chữ"><Seg value={settings.font} onChange={set("font")} options={[["sm", "Nhỏ"], ["md", "Vừa"], ["lg", "Lớn"]]} /></Row>
          <div className="text-xs font-bold uppercase tracking-wider text-muted pt-2">Tiếng Trung</div>
          <Row label="Pinyin"><Seg value={settings.showPinyin} onChange={set("showPinyin")} options={[[true, "Hiện"], [false, "Ẩn"]]} /></Row>
          <Row label="Tô màu thanh điệu"><Seg value={settings.toneColors} onChange={set("toneColors")} options={[[true, "Bật"], [false, "Tắt"]]} /></Row>
          <Row label="Chữ"><Seg value={settings.traditional} onChange={set("traditional")} options={[[false, "Giản thể"], [true, "Phồn thể"]]} /></Row>
          <Row label={`Tốc độ đọc: ${settings.rate.toFixed(2)}×`}>
            <input type="range" min={0.5} max={1.3} step={0.05} value={settings.rate} onChange={(e) => setSettings({ rate: Number(e.target.value) })} className="w-full accent-[var(--primary)]" />
          </Row>
          <Row label={`Mục tiêu mỗi ngày: ${settings.dailyGoal} XP`}>
            <Seg value={settings.dailyGoal} onChange={set("dailyGoal")} options={[[20, "Nhẹ"], [50, "Vừa"], [100, "Chăm"], [200, "Cày"]]} />
          </Row>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              useProgress.getState().openOnboarding();
            }}
            className="btn btn-ghost !px-2.5 !py-1.5 text-xs w-full justify-center"
          >
            <Compass size={13} /> Chọn lại trình độ & lộ trình học
          </button>
          <BackupRow onOpenAccount={() => { setOpen(false); useAuth.getState().setModalOpen(true); }} />
          <p className="text-[11px] text-muted pt-1">Tiến độ lưu tức thì trên trình duyệt và có thể đồng bộ tự động đa thiết bị khi đăng nhập tài khoản.</p>
        </div>
      )}
    </div>
  );
}

const OFFLINE_CACHE_NAME = "nopochin-v11";
const OFFLINE_URLS = [
  "/data/hsk/1.json",
  "/data/hsk/2.json",
  "/data/hsk/3.json",
  "/data/chars.json",
  "/data/s2t.json",
  "/data/syllables.json",
  "/data/sentences.json",
  "/data/mock-src.json",
  "/data/dict-core.json",
  "/",
  "/lo-trinh/",
  "/lo-trinh/nhap-mon/",
  "/lo-trinh/ngu-phap/",
  "/lo-trinh/hsk/1/",
  "/lo-trinh/hsk/1/hoc/",
  "/lo-trinh/hsk/1/bai-tap/",
  "/lo-trinh/hsk/2/",
  "/lo-trinh/hsk/2/hoc/",
  "/lo-trinh/hsk/2/bai-tap/",
  "/lo-trinh/hsk/3/",
  "/lo-trinh/hsk/3/hoc/",
  "/lo-trinh/hsk/3/bai-tap/",
  "/giao-tiep/",
  "/giao-tiep/chao-hoi/",
  "/giao-tiep/gioi-thieu/",
  "/on-tap/",
  "/doc/",
  "/doc/tu-nhap/",
  "/doc/hsk1-01-ni-hao/",
  "/doc/hsk1-02-wo-de-jia/",
  "/thi-thu/",
  "/cong-cu/",
  "/cong-cu/tu-dien/",
  "/cong-cu/bang-pinyin/",
  "/cong-cu/luyen-thanh-dieu/",
  "/cong-cu/cap-am/",
  "/cong-cu/so-dem/",
  "/cong-cu/luyen-viet/",
  "/cong-cu/bo-thu/",
  "/cong-cu/shadowing/",
  "/cong-cu/tro-ly-ai/",
  "/cong-cu/tu-dong-nghia/",
];

function BackupRow({ onOpenAccount }: { onOpenAccount: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const importBackup = useProgress((s) => s.importBackup);
  const resetAll = useProgress((s) => s.resetAll);
  const authConfigured = useAuth((s) => s.configured);
  const authUser = useAuth((s) => s.user);
  const [msg, setMsg] = useState("");
  const [offlineBusy, setOfflineBusy] = useState(false);

  const saveOffline = async () => {
    setOfflineBusy(true);
    setMsg("Đang tải dữ liệu HSK 1–3…");
    try {
      const cache = typeof caches !== "undefined" ? await caches.open(OFFLINE_CACHE_NAME) : null;
      let done = 0;
      for (const u of OFFLINE_URLS) {
        const res = await fetch(u, { redirect: "follow" });
        if (res.ok && !res.redirected && cache) await cache.put(u, res.clone());
        done++;
        setMsg(`Đang tải dữ liệu offline… ${Math.round((done / OFFLINE_URLS.length) * 100)}%`);
      }
      setMsg("✓ Đã tải dữ liệu HSK 1–3 để học offline.");
    } catch {
      setMsg("Không tải đủ dữ liệu offline. Kiểm tra lại mạng.");
    } finally {
      setOfflineBusy(false);
    }
  };

  const download = () => {
    const data = makeBackup(useProgress.getState());
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nopochin-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg("Đã tải bản sao lưu.");
  };

  const restore = async (f: File) => {
    try {
      const json = JSON.parse(await f.text());
      if (!confirm("Khôi phục sẽ thay thế toàn bộ tiến độ hiện tại. Tiếp tục?")) return;
      const ok = importBackup(json);
      if (ok && useAuth.getState().user) {
        void useAuth.getState().overwriteCloudState(snapshot(useProgress.getState()));
      }
      setMsg(ok ? "✓ Đã khôi phục tiến độ." : "File không phải bản sao lưu NopoChin hợp lệ.");
    } catch {
      setMsg("Không đọc được file.");
    }
  };

  return (
    <div className="space-y-1 pt-2 border-t border-border">
      <div className="text-xs font-bold uppercase tracking-wider text-muted">Dữ liệu học</div>
      <div className="grid grid-cols-1 gap-1.5">
        {authConfigured && (
          <button onClick={onOpenAccount} className="btn btn-primary !px-2 !py-1.5 text-xs justify-center">
            <Cloud size={13} /> {authUser ? `Đã nối: ${authUser.email ?? "Tài khoản"}` : "Đăng nhập đồng bộ đám mây"}
          </button>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <button onClick={download} className="btn btn-ghost !px-2 !py-1.5 text-xs whitespace-nowrap"><Download size={13} /> Sao lưu</button>
          <button onClick={() => fileRef.current?.click()} className="btn btn-ghost !px-2 !py-1.5 text-xs whitespace-nowrap"><Upload size={13} /> Khôi phục</button>
        </div>
        <button onClick={saveOffline} disabled={offlineBusy} className="btn btn-ghost !px-2 !py-1.5 text-xs">
          <WifiOff size={13} /> {offlineBusy ? "Đang tải offline…" : "Tải dữ liệu học offline (HSK 1–3)"}
        </button>
        <button
          onClick={() => {
            if (confirm("Xóa toàn bộ tiến độ học?") && confirm("Chắc chắn chứ? Không thể hoàn tác.")) {
              resetAll();
              if (useAuth.getState().user) {
                void useAuth.getState().overwriteCloudState(snapshot(useProgress.getState()));
              }
              setMsg("Đã xóa tiến độ.");
            }
          }}
          className="btn btn-ghost !px-2 !py-1.5 text-xs !text-danger"
        >
          <Trash2 size={13} /> Xóa toàn bộ tiến độ
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" data-testid="restore-input" onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
      {msg && <div className="text-[11px] text-jade">{msg}</div>}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-sm font-medium">{label}</div>
      {children}
    </div>
  );
}
