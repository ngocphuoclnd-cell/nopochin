"use client";
import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("[NopoChin GlobalError]", error);
  }, [error]);

  const exportAndReload = () => {
    try {
      const raw = window.localStorage.getItem("nopochin-progress");
      if (raw) {
        const blob = new Blob([raw], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `nopochin-emergency-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
      }
    } catch {
      // ignore
    }
  };

  return (
    <html lang="vi">
      <head>
        <title>Sự cố tạm thời · NopoChin</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "1.5rem",
          fontFamily: "system-ui, -apple-system, sans-serif",
          background: "#f7f1e5",
          color: "#2a211c",
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            background: "#fffdf8",
            border: "1px solid #e6dccb",
            borderRadius: "20px",
            padding: "2rem",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, margin: "0 0 0.75rem" }}>NopoChin gặp sự cố hiển thị</h1>
          <p style={{ fontSize: "0.9rem", color: "#7a6a5e", lineHeight: 1.5, margin: "0 0 1.25rem" }}>
            Bạn có thể tải lại ngay hoặc xuất nhanh bản sao lưu tiến độ từ trình duyệt trước khi làm mới.
          </p>
          <div style={{ display: "flex", gap: "0.5rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => (retry ?? reset)?.()}
              style={{
                background: "#8e1f2b",
                color: "#fff8ef",
                border: "none",
                borderRadius: "999px",
                padding: "0.6rem 1.2rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Thử tải lại
            </button>
            <button
              type="button"
              onClick={exportAndReload}
              style={{
                background: "#fffdf8",
                color: "#2a211c",
                border: "1px solid #e6dccb",
                borderRadius: "999px",
                padding: "0.6rem 1.2rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Sao lưu dữ liệu
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
