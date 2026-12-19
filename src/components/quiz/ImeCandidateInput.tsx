"use client";
import { useMemo, useState } from "react";
import { Keyboard } from "lucide-react";
import type { Word } from "@/lib/types";
import { plainImePinyin } from "@/lib/quiz";

export interface ImeCandidateInputProps {
  pool: Word[];
  presetCandidates?: string[];
  targetWord?: Word;
  value: string;
  onChange: (hanzi: string) => void;
  onSubmit?: (finalHanzi?: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * Mô phỏng thanh ứng viên bộ gõ tiếng Trung (IME Candidate Bar) như thi HSK trên máy (机考) & WeChat:
 * - Gõ Pinyin không dấu (vd: "zai", "zuo", "shijian", "nv") -> hiện danh sách ứng viên chữ Hán đồng âm/gần âm.
 * - Bấm phím số 1–5 hoặc chạm vào ứng viên để chọn chữ Hán; cũng cho phép gõ trực tiếp chữ Hán bằng bộ gõ hệ thống.
 */
export function ImeCandidateInput({
  pool,
  presetCandidates,
  targetWord,
  value,
  onChange,
  onSubmit,
  disabled,
  placeholder = "Gõ pinyin không dấu (vd: xue xi, zai) hoặc Gõ chữ Hán…",
}: ImeCandidateInputProps) {
  const [buffer, setBuffer] = useState("");

  const normalizedQuery = useMemo(() => plainImePinyin(buffer), [buffer]);

  const candidates = useMemo(() => {
    if (!normalizedQuery) return [];
    const targetPlain = targetWord ? plainImePinyin(targetWord.py) : "";
    const out: string[] = [];
    const seen = new Set<string>();
    const push = (hz: string) => {
      if (hz && !seen.has(hz)) {
        seen.add(hz);
        out.push(hz);
      }
    };

    // Nếu Pinyin đang gõ khớp tiền tố (từ 2 ký tự trở lên hoặc trùng trọn vẹn) với từ mục tiêu và có danh sách đồng âm dựng sẵn
    const matchesTarget =
      targetPlain &&
      (normalizedQuery === targetPlain ||
        (normalizedQuery.length >= 2 && targetPlain.startsWith(normalizedQuery)));

    if (matchesTarget && presetCandidates?.length) {
      for (const hz of presetCandidates) push(hz);
    }

    // Quét kho từ vựng của cấp độ để hiển thị đúng như bộ gõ IME thật
    const exactMatches: Word[] = [];
    const prefixMatches: Word[] = [];
    for (const w of pool) {
      const wp = plainImePinyin(w.py);
      if (!wp) continue;
      if (wp === normalizedQuery) exactMatches.push(w);
      else if (wp.startsWith(normalizedQuery)) prefixMatches.push(w);
    }
    for (const w of exactMatches) {
      push(w.hz);
      if (out.length >= 6) break;
    }
    for (const w of prefixMatches) {
      if (out.length >= 6) break;
      push(w.hz);
    }
    return out.slice(0, 5);
  }, [normalizedQuery, pool, presetCandidates, targetWord]);

  const pickCandidate = (hz: string) => {
    const next = value + hz;
    onChange(next);
    setBuffer("");
  };

  const handleRawInput = (raw: string) => {
    // Nếu người dùng gõ trực tiếp chữ Hán bằng bộ gõ hệ thống
    if (/\p{Script=Han}/u.test(raw)) {
      const hanOnly = [...raw].filter((c) => /\p{Script=Han}/u.test(c)).join("");
      onChange(value + hanOnly);
      setBuffer("");
      return;
    }
    setBuffer(raw);
  };

  return (
    <div className="space-y-2.5 max-w-xl mx-auto w-full" data-testid="ime-box">
      {/* Ô hiển thị chữ Hán đã chọn */}
      <div className="rounded-2xl border-2 border-border bg-surface px-4 py-3 flex items-center justify-between gap-2 min-h-[58px]">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1 shrink-0">
            <Keyboard size={14} className="text-primary" /> Chữ đã chọn:
          </span>
          {value ? (
            <span className="han text-3xl font-bold text-ink" data-testid="ime-selected">{value}</span>
          ) : (
            <span className="text-sm text-muted italic">Chưa chọn chữ Hán nào</span>
          )}
        </div>
        {value && !disabled && (
          <div className="flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onChange([...value].slice(0, -1).join(""))}
              className="btn btn-ghost !py-1 !px-2.5 text-xs"
            >
              ⌫ Xóa 1 chữ
            </button>
          </div>
        )}
      </div>

      {/* Ô gõ phiên âm Pinyin mở thanh ứng viên */}
      {!disabled && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={buffer}
              disabled={disabled}
              data-testid="ime-pinyin-input"
              onChange={(e) => handleRawInput(e.target.value)}
              onKeyDown={(e) => {
                if (/^[1-5]$/.test(e.key) && candidates.length >= Number(e.key)) {
                  e.preventDefault();
                  pickCandidate(candidates[Number(e.key) - 1]);
                  return;
                }
                if (e.key === " " && candidates.length > 0) {
                  e.preventDefault();
                  pickCandidate(candidates[0]);
                  return;
                }
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (buffer && candidates.length > 0 && !value) {
                    const chosen = candidates[0];
                    onChange(chosen);
                    setBuffer("");
                    onSubmit?.(chosen);
                  } else if (value) {
                    onSubmit?.(value);
                  }
                }
              }}
              placeholder={placeholder}
              className="flex-1 min-w-0 rounded-2xl border-2 border-border focus:border-primary px-4 py-2.5 text-base bg-bg outline-none"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
            {onSubmit && (
              <button
                type="button"
                disabled={!value && !buffer.trim()}
                onClick={() => {
                  if (value) {
                    onSubmit(value);
                  } else if (candidates.length > 0) {
                    const chosen = candidates[0];
                    onChange(chosen);
                    setBuffer("");
                    onSubmit(chosen);
                  } else if (buffer.trim()) {
                    const raw = buffer.trim();
                    onChange(raw);
                    setBuffer("");
                    onSubmit(raw);
                  }
                }}
                data-testid="ime-submit"
                className="btn btn-primary disabled:opacity-45"
              >
                Kiểm tra
              </button>
            )}
          </div>

          {/* Thanh Candidate Bar giống bộ gõ tiếng Trung */}
          {normalizedQuery && (
            <div
              className="rounded-2xl border border-primary/30 bg-primary-soft/40 p-2.5 flex flex-wrap items-center gap-2 animate-pop"
              data-testid="ime-candidates"
            >
              <span className="text-xs font-bold text-primary px-1.5">{normalizedQuery} ▸</span>
              {candidates.length > 0 ? (
                candidates.map((hz, idx) => (
                  <button
                    key={hz + idx}
                    type="button"
                    data-testid={`ime-cand-${idx + 1}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickCandidate(hz)}
                    className="rounded-xl border border-border bg-surface hover:border-primary hover:bg-bg-soft px-3 py-1.5 flex items-center gap-1.5 shadow-sm transition"
                  >
                    <span className="kbd !text-[11px]">{idx + 1}</span>
                    <span className="han text-xl font-bold">{hz}</span>
                  </button>
                ))
              ) : (
                <span className="text-xs text-muted">
                  Chưa khớp từ nào trong cấp — kiểm tra lại Pinyin (dùng “v” cho “ü”, vd: nv, lv).
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
