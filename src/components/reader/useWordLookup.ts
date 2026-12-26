"use client";
import { useEffect, useRef, useState } from "react";
import { useFocusTrap } from "@/lib/useFocusTrap";

export function useWordLookup(suspended = false) {
  const [sel, setSel] = useState<{ p: number; i: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const active = !!sel && !suspended;
  // The user may select a different word while the panel is still open.
  useFocusTrap(active, panel, false);
  const close = () => {
    setSel(null);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!active) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      close();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);

  function open(button: HTMLButtonElement, p: number, i: number) {
    trigger.current = button;
    setSel({ p, i });
    if (panel.current) {
      panel.current.scrollTop = 0;
      panel.current.querySelector("button")?.focus({ preventScroll: true });
    }
  }
  return { sel, panel, open, close };
}
