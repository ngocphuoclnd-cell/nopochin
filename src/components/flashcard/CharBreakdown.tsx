"use client";
import { useEffect, useState } from "react";
import { loadChars } from "@/lib/data";
import { findRadicalVi } from "@/lib/radicals";
import type { CharInfo } from "@/lib/types";

/** Bỏ ký tự mô tả cấu trúc IDS (⿰⿱…) vì nhiều font không có */
export const parts = (dec?: string) => [...(dec ?? "")].filter((c) => !/[\u2ff0-\u2fff？?]/u.test(c));

/** Chiết tự 100% tiếng Việt: Hán Việt + nghĩa gốc + tên/ý nghĩa Bộ thủ + thành phần cấu tạo */
export function CharBreakdown({ hz }: { hz: string }) {
  const [chars, setChars] = useState<Record<string, CharInfo> | null>(null);
  useEffect(() => { loadChars().then(setChars).catch(() => {}); }, []);
  if (!chars) return null;
  const list = [...new Set([...hz])].filter((c) => chars[c]);
  if (!list.length) return null;
  return (
    <div className="grid gap-2">
      {list.map((c, i) => {
        const info = chars[c];
        const radVi = findRadicalVi(info.rad);
        const comp = parts(info.dec);
        return (
          <div key={i} className="flex gap-3 items-start rounded-xl bg-bg p-2.5 border border-border">
            <span className="han text-3xl leading-none w-10 text-center text-primary">{c}</span>
            <div className="text-sm min-w-0">
              <div>
                <b className="uppercase text-ink">{info.hv ?? "—"}</b>
                {info.nv && <span className="text-muted"> · {info.nv}</span>}
              </div>
              <div className="text-xs text-muted mt-0.5">
                {info.rad && (
                  <>
                    Bộ <span className="han-sans font-semibold text-ink">{info.rad}</span>
                    {radVi && <span> ({radVi.viName} – {radVi.meaning})</span>}
                  </>
                )}
                {comp.length > 1 && (
                  <>
                    {info.rad ? " · " : ""}Gồm{" "}
                    <span className="han-sans text-ink">
                      {comp
                        .map((p) => {
                          const pRad = findRadicalVi(p);
                          const pHv = chars[p]?.hv ?? pRad?.hv;
                          return pHv ? `${p} (${pHv})` : p;
                        })
                        .join(" + ")}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
