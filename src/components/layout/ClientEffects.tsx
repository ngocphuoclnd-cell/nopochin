"use client";
import { useEffect } from "react";
import { useProgress } from "@/store/progress";

/** Đồng bộ cài đặt giao diện (sáng/tối, cỡ chữ, tốc độ đọc) lên <html> */
export function ClientEffects() {
  const settings = useProgress((s) => s.settings);
  useEffect(() => {
    const el = document.documentElement;
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      el.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    el.dataset.font = settings.font;
    localStorage.setItem("nopochin-rate", String(settings.rate));
    if (settings.theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [settings.theme, settings.font, settings.rate]);
  return null;
}
