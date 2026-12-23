"use client";
import { Keyboard } from "lucide-react";
import type { Word } from "@/lib/types";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { useDisplayZh } from "@/components/common/Tone";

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
 * Ô gõ Pinyin chọn chữ Hán đồng âm (chuẩn thi HSK trên máy 机考 & bộ gõ Sogou/Microsoft Pinyin):
 * - Gõ trực tiếp và xóa Backspace ngay trên 1 dòng con trỏ duy nhất.
 * - Hỗ trợ Space / 1–5 chốt chữ, - / = (‹ / ›) lật trang đồng âm, gõ tắt chữ đầu (nh -> 你好) và tương thích 100% IME hệ thống.
 */
export function ImeCandidateInput({
  pool,
  presetCandidates,
  targetWord,
  value,
  onChange,
  onSubmit,
  disabled,
  placeholder = "Gõ pinyin không dấu (vd: nihao, xue xi)…",
}: ImeCandidateInputProps) {
  const dzh = useDisplayZh();
  const committedHanzi = [...value].filter((c) => /\p{Script=Han}/u.test(c)).join("");

  const handleCheck = (valToCheck?: string) => {
    const raw = valToCheck ?? value;
    const committed = commitTrailingPinyin(raw, { pool, presetCandidates, targetWord }).trim();
    if (committed !== value) onChange(committed);
    if (committed) onSubmit?.(committed);
  };

  return (
    <div className="space-y-2.5 max-w-xl mx-auto w-full" data-testid="ime-box">
      <div className="flex items-start gap-2">
        <ChineseImeInput
          wrapperClassName="flex-1 min-w-0"
          value={value}
          onChange={onChange}
          onEnterSubmit={(finalVal) => handleCheck(finalVal)}
          commitFirstOnEnter
          enableChinesePunctuation={false}
          disabled={disabled}
          pool={pool}
          presetCandidates={presetCandidates}
          targetWord={targetWord}
          placeholder={placeholder}
          inputTestId="ime-pinyin-input"
          candidatesTestId="ime-candidates"
          candTestIdPrefix="ime-cand-"
          className="w-full rounded-2xl border-2 border-border focus:border-primary px-4 !pr-16 py-2.5 text-lg placeholder:text-sm han-sans bg-surface outline-none"
        />
        {onSubmit && !disabled && (
          <button
            type="button"
            disabled={!value.trim()}
            onClick={() => handleCheck()}
            data-testid="ime-submit"
            className="btn btn-primary shrink-0 !py-3 disabled:opacity-45"
          >
            Kiểm tra
          </button>
        )}
      </div>

      {/* Thanh trạng thái chữ Hán đã chốt trên dòng gõ */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-muted min-h-[24px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Keyboard size={13} className="text-primary shrink-0" />
          {committedHanzi ? (
            <span>
              Chữ Hán đã chọn:{" "}
              <b className="han text-lg font-bold text-ink ml-1" data-testid="ime-selected">
                {dzh(committedHanzi)}
              </b>
            </span>
          ) : (
            <span>Gõ Pinyin không dấu → bấm <b>Space</b> hoặc <b>1–5</b> chọn chữ · <b>Backspace</b> để xóa lùi</span>
          )}
        </div>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-xs font-semibold text-muted hover:text-primary shrink-0"
          >
            ⌫ Xóa hết
          </button>
        )}
      </div>
    </div>
  );
}
