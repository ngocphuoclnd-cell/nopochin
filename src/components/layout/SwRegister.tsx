"use client";
import { useEffect } from "react";

/** Chỉ đăng ký Service Worker ở bản build thật (production), tránh lưu đệm khi chạy next dev */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
