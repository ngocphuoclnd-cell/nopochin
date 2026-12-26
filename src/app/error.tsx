"use client";
import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Download, Home } from "lucide-react";

export default function AppError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("[NopoChin ErrorBoundary]", error);
  }, [error]);

  const message =
    error instanceof Error && error.message
      ? error.message
      : "Đã xảy ra lỗi hiển thị không mong muốn.";

  const exportEmergencyBackup = () => {
    try {
      const raw = window.localStorage.getItem("nopochin-progress");
      if (!raw) return;
      const blob = new Blob([raw], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `nopochin-emergency-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      // bỏ qua nếu trình duyệt chặn localStorage
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="card p-6 md:p-8 text-center space-y-4">
        <span className="w-12 h-12 mx-auto rounded-2xl bg-danger-soft text-danger grid place-items-center">
          <AlertTriangle size={24} />
        </span>
        <h1 className="text-2xl font-extrabold">Trang gặp sự cố tạm thời</h1>
        <p className="text-sm text-muted">
          Dữ liệu học tập trên trình duyệt của bạn vẫn được giữ nguyên. Hãy thử tải lại trang hoặc xuất bản sao lưu khẩn cấp bên dưới.
        </p>
        <p className="text-xs text-muted/80 bg-bg rounded-xl p-2.5 font-mono break-words">{message}</p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <button type="button" onClick={() => (retry ?? reset)?.()} className="btn btn-primary">
            <RotateCcw size={15} /> Thử tải lại
          </button>
          <Link href="/" className="btn btn-ghost">
            <Home size={15} /> Về trang chủ
          </Link>
          <button type="button" onClick={exportEmergencyBackup} className="btn btn-ghost text-xs">
            <Download size={14} /> Sao lưu dữ liệu khẩn cấp
          </button>
        </div>
      </div>
    </div>
  );
}
