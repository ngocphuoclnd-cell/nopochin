"use client";
import { useEffect, useState } from "react";
import { loadChars } from "@/lib/data";
import type { CharInfo } from "@/lib/types";

/** bỏ ký tự mô tả cấu trúc IDS (⿰⿱…) vì nhiều font không có */
export const parts = (dec?: string) => [...(dec ?? "")].filter((c) => !/[\u2ff0-\u2fff？?]/.test(c));

/** Chiết tự: Hán Việt + nghĩa gốc + bộ thủ của từng chữ */
export function CharBreakdown({ hz }: { hz: string }) {
  const [chars, setChars] = useState<Record<string, CharInfo> | null>(null);
  useEffect(() => { loadChars().then(setChars).catch(() => {}); }, []);
  if (!chars) return null;
  const list = [...hz].filter((c) => chars[c]);
  if (!list.length) return null;
  return (
    <div className="grid gap-2">
      {list.map((c, i) => {
        const info = chars[c];
        return (
          <div key={i} className="flex gap-3 items-start rounded-xl bg-bg p-2.5 border border-border">
            <span className="han text-3xl leading-none w-10 text-center text-primary">{c}</span>
            <div className="text-sm min-w-0">
              <div><b className="uppercase text-ink">{info.hv ?? "—"}</b>{info.nv && <span className="text-muted"> · {info.nv}</span>}</div>
              <div className="text-xs text-muted mt-0.5">
                {info.rad && <>Bộ <span className="han-sans text-ink">{info.rad}</span></>}
                {parts(info.dec).length > 1 && <> · Gồm <span className="han-sans text-ink">{parts(info.dec).join(" + ")}</span></>}
                {info.ety && <> · <span title="Giải thích cấu tạo (tiếng Anh, Make Me a Hanzi)"><span className="font-semibold">EN:</span> <i>{info.ety}</i></span></>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
