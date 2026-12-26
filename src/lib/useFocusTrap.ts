"use client";
import { useEffect, type RefObject } from "react";

const FOCUSABLE_SEL =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Giữ vòng tiêu điểm bàn phím (Tab / Shift+Tab) bên trong hộp thoại và trả tiêu điểm về phần tử cũ khi đóng */
export function useFocusTrap(active: boolean, containerRef: RefObject<HTMLElement | null>, restoreFocus = true): void {
  useEffect(() => {
    if (!active) return;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = containerRef.current;
    if (!el) return;

    const getFocusable = () =>
      Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SEL)).filter(
        (node) => node.offsetParent !== null || node.getClientRects().length > 0,
      );

    // Đưa tiêu điểm vào phần tử đầu tiên nếu tiêu điểm hiện tại chưa nằm trong modal
    if (!el.contains(document.activeElement)) {
      const list = getFocusable();
      (list[0] ?? el).focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = getFocusable();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !el.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !el.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (restoreFocus && prevFocused && document.contains(prevFocused)) {
        prevFocused.focus();
      }
    };
  }, [active, containerRef, restoreFocus]);
}
