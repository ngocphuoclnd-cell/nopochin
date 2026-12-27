"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Word } from "@/lib/types";
import {
  extractTrailingPinyinAtCursor,
  mapChinesePunctuation,
  queryIme,
  warmImeIndex,
  type ImeCandidate,
} from "@/lib/ime";
import { useDisplayZh } from "@/components/common/Tone";

const PAGE_SIZE = 5;

export interface ChineseImeInputProps {
  value: string;
  onChange: (next: string) => void;
  /** Gọi khi bấm Enter lúc không còn Pinyin gõ dở (hoặc sau khi tự chốt ứng viên 1 nếu commitFirstOnEnter = true) */
  onEnterSubmit?: (finalValue: string) => void;
  /** Khi chọn 1 ứng viên chữ Hán (hữu ích cho DeckEditor tự điền Pinyin) */
  onPickCandidate?: (cand: ImeCandidate, nextValue: string) => void;
  multiline?: boolean;
  rows?: number;
  disabled?: boolean;
  placeholder?: string;
  enPlaceholder?: string;
  className?: string;
  wrapperClassName?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
  /** true cho ô bài thi/luyện chữ (Enter chốt luôn chữ Hán số 1); false cho ô chat/đặt câu (Enter giữ chữ Latinh kiểu Sogou) */
  commitFirstOnEnter?: boolean;
  /** Tự đổi . , ? ! -> 。 ， ？ ！ khi ở chế độ 中 */
  enableChinesePunctuation?: boolean;
  defaultMode?: "zh" | "en";
  showModeToggle?: boolean;
  compactBar?: boolean;
  pool?: Word[];
  presetCandidates?: string[];
  targetWord?: Word;
  inputTestId?: string;
  candidatesTestId?: string;
  candTestIdPrefix?: string;
  modeToggleTestId?: string;
}

/**
 * Ô nhập tiếng Trung chuẩn thao tác người bản xứ (Sogou / Microsoft Pinyin):
 * - Gõ Pinyin không dấu & xóa Backspace trực tiếp trên 1 dòng con trỏ duy nhất.
 * - Space / 1–5 chọn chữ, - / = (hoặc ‹ / ›) lật trang đồng âm, Shift đổi nhanh 中 / 英.
 * - Tự nhường 100% (isComposing) nếu máy người dùng đã bật sẵn bộ gõ tiếng Trung của hệ điều hành.
 */
export function ChineseImeInput({
  value,
  onChange,
  onEnterSubmit,
  onPickCandidate,
  multiline = false,
  rows = 2,
  disabled = false,
  placeholder,
  enPlaceholder,
  className = "",
  wrapperClassName = "",
  autoFocus = false,
  ariaLabel,
  commitFirstOnEnter = false,
  enableChinesePunctuation = true,
  defaultMode = "zh",
  showModeToggle = true,
  compactBar = false,
  pool,
  presetCandidates,
  targetWord,
  inputTestId,
  candidatesTestId = "ime-candidates",
  candTestIdPrefix = "ime-cand-",
  modeToggleTestId = "ime-mode-toggle",
}: ChineseImeInputProps) {
  const dzh = useDisplayZh();
  const [mode, setMode] = useState<"zh" | "en">(defaultMode);
  const [cursor, setCursor] = useState<number>(value.length);
  const [isComposing, setIsComposing] = useState(false);
  const [dictionary, setDictionary] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const [pageState, setPageState] = useState<{ token: string; page: number }>({ token: "", page: 0 });

  const elRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const composingRef = useRef(false);
  const shiftTapRef = useRef(false);
  const suppressCharRef = useRef<{
    char: string;
    expectedValue: string;
    expectedCursor: number;
  } | null>(null);

  const armKeySuppression = (char: string, expectedValue: string, expectedCursor: number) => {
    const entry = { char, expectedValue, expectedCursor };
    suppressCharRef.current = entry;
    setTimeout(() => {
      if (suppressCharRef.current === entry) suppressCharRef.current = null;
    }, 120);
  };

  const warmedRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const ensureImeWarmed = () => {
    if (warmedRef.current) return;
    warmedRef.current = true;
    setDictionary("loading");
    warmImeIndex()
      .then(() => {
        if (mountedRef.current) setDictionary("ready");
      })
      .catch(() => {
        // Keep lesson candidates usable until the user retries.
        if (mountedRef.current) setDictionary("failed");
      });
  };

  const effectiveCursor = Math.min(cursor, value.length);

  const trailing = useMemo(() => {
    if (disabled || mode !== "zh" || isComposing) return null;
    return extractTrailingPinyinAtCursor(value, effectiveCursor);
  }, [disabled, mode, isComposing, value, effectiveCursor]);

  const imeResult = useMemo(() => {
    if (!trailing) return null;
    // Recompute as soon as the shared dictionary becomes available.
    void dictionary;
    return queryIme(trailing.token, {
      pool,
      presetCandidates,
      targetWord,
      limit: 50,
    });
  }, [trailing, dictionary, pool, presetCandidates, targetWord]);

  const allCandidates = imeResult?.candidates ?? [];
  const totalPages = Math.max(1, Math.ceil(allCandidates.length / PAGE_SIZE));
  const rawPage = pageState.token === (trailing?.token ?? "") ? pageState.page : 0;
  const page = Math.min(Math.max(0, rawPage), totalPages - 1);
  const pageCandidates = allCandidates.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const moveFocusCursor = (pos: number) => {
    setCursor(pos);
    requestAnimationFrame(() => {
      const el = elRef.current;
      if (!el) return;
      try {
        el.focus({ preventScroll: true });
        el.setSelectionRange(pos, pos);
      } catch {
        // bỏ qua nếu input bị disable ngay sau khi nộp
      }
    });
  };

  const applyCandidate = (cand: ImeCandidate, submitAfter = false, triggerKey?: string) => {
    if (!trailing) return;
    const consumed = Math.min(trailing.token.length, Math.max(1, cand.consumeLen));
    const chosenHz = dzh(cand.hanzi);
    const nextValue =
      value.slice(0, trailing.start) +
      chosenHz +
      value.slice(trailing.start + consumed);
    // Đặt con trỏ ở cuối phần Pinyin còn lại để chuỗi chưa chốt (局部上屏) tiếp tục hiện ứng viên ngay lập tức
    const nextCursor = trailing.end - consumed + chosenHz.length;
    if (triggerKey) armKeySuppression(triggerKey, nextValue, nextCursor);
    onChange(nextValue);
    onPickCandidate?.({ ...cand, hanzi: chosenHz }, nextValue);
    setPageState({ token: "", page: 0 });

    const stillTrailing = extractTrailingPinyinAtCursor(nextValue, nextCursor);
    if (submitAfter && !stillTrailing) {
      onEnterSubmit?.(nextValue);
    } else {
      moveFocusCursor(nextCursor);
    }
  };

  const flipPage = (delta: number) => {
    if (!trailing || totalPages <= 1) return;
    const nextPage = Math.min(totalPages - 1, Math.max(0, page + delta));
    setPageState({ token: trailing.token, page: nextPage });
  };

  const syncCursorFromDom = (target: HTMLInputElement | HTMLTextAreaElement) => {
    setCursor(target.selectionStart ?? target.value.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    // 1. Nhường tuyệt đối khi người dùng đang bật bộ gõ hệ thống thật (Microsoft Pinyin / Sogou / Unikey đang gõ tổ hợp IME)
    if (e.nativeEvent.isComposing || composingRef.current || e.keyCode === 229) {
      shiftTapRef.current = false;
      return;
    }

    // Theo dõi bấm phím Shift đơn để chuyển nhanh 中 <-> 英 giống hệt bộ gõ Windows Trung Quốc
    if (e.key === "Shift") {
      if (!e.repeat) shiftTapRef.current = true;
      return;
    }
    shiftTapRef.current = false;

    if (disabled) return;

    // 2. Khi đang mở thanh ứng viên Pinyin ở chế độ 中
    if (mode === "zh" && trailing) {
      if (/^[1-5]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (pageCandidates[idx]) {
          e.preventDefault();
          e.stopPropagation();
          applyCandidate(pageCandidates[idx], false, e.key);
          return;
        }
      }

      if (e.key === " " && pageCandidates.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        applyCandidate(pageCandidates[0], false, " ");
        return;
      }

      if ((e.key === "=" || e.key === "PageDown" || (!multiline && e.key === "ArrowDown")) && totalPages > 1) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "=") armKeySuppression("=", value, effectiveCursor);
        flipPage(1);
        return;
      }

      if ((e.key === "-" || e.key === "PageUp" || (!multiline && e.key === "ArrowUp")) && totalPages > 1) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "-") armKeySuppression("-", value, effectiveCursor);
        flipPage(-1);
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        const cleared = value.slice(0, trailing.start) + value.slice(trailing.end);
        onChange(cleared);
        moveFocusCursor(trailing.start);
        return;
      }

      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        if (commitFirstOnEnter && pageCandidates.length > 0) {
          applyCandidate(pageCandidates[0], true);
        } else {
          // Chuẩn Sogou ở ô văn bản tự do: bấm Enter giữ nguyên chữ Latinh vừa gõ (vd: "APP", "HSK") bằng cách chèn khoảng trắng tách token hoặc nhảy qua chế độ chốt thô
          const nextVal = value.slice(0, trailing.end) + " " + value.slice(trailing.end);
          onChange(nextVal);
          moveFocusCursor(trailing.end + 1);
        }
        return;
      }
    }

    // 3. Tự động đổi dấu câu . , ? ! -> 。 ， ？ ！ khi ở chế độ 中 và không có Pinyin đang gõ dở
    if (
      mode === "zh" &&
      enableChinesePunctuation &&
      !trailing &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      e.key.length === 1
    ) {
      const target = e.currentTarget;
      const selStart = target.selectionStart ?? value.length;
      const selEnd = target.selectionEnd ?? selStart;
      const prevChar = selStart > 0 ? value[selStart - 1] : "";
      const zhPunct = mapChinesePunctuation(e.key, prevChar);
      if (zhPunct) {
        e.preventDefault();
        const nextVal = value.slice(0, selStart) + zhPunct + value.slice(selEnd);
        const nextCur = selStart + zhPunct.length;
        armKeySuppression(e.key, nextVal, nextCur);
        onChange(nextVal);
        moveFocusCursor(nextCur);
        return;
      }
    }

    // 4. Bấm Enter nộp bài / gửi tin nhắn khi không còn Pinyin gõ dở
    if (e.key === "Enter" && !e.shiftKey && onEnterSubmit && (!multiline || !e.shiftKey)) {
      if (!multiline) {
        e.preventDefault();
        e.stopPropagation();
        onEnterSubmit(value);
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "Shift" && shiftTapRef.current) {
      shiftTapRef.current = false;
      setMode((m) => (m === "zh" ? "en" : "zh"));
      return;
    }
    syncCursorFromDom(e.currentTarget);
  };

  const sharedProps = {
    ref: elRef,
    value,
    disabled,
    autoFocus,
    placeholder: mode === "en" && enPlaceholder ? enPlaceholder : placeholder,
    "aria-label": ariaLabel,
    "data-testid": inputTestId,
    autoComplete: "off",
    autoCapitalize: "off",
    spellCheck: false,
    onCompositionStart: () => {
      composingRef.current = true;
      setIsComposing(true);
    },
    onCompositionEnd: (e: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      composingRef.current = false;
      setIsComposing(false);
      syncCursorFromDom(e.currentTarget);
    },
    onBeforeInput: (e: React.FormEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const sup = suppressCharRef.current;
      const data = (e.nativeEvent as InputEvent).data;
      if (sup && data === sup.char) {
        e.preventDefault();
      }
    },
    onFocus: () => {
      ensureImeWarmed();
    },
    onPointerEnter: () => {
      ensureImeWarmed();
    },
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      ensureImeWarmed();
      const rawVal = e.target.value;
      const sup = suppressCharRef.current;
      if (sup) {
        suppressCharRef.current = null;
        const selPos = (e.target.selectionStart ?? rawVal.length) - sup.char.length;
        const stripAt = (pos: number) =>
          pos >= 0 && rawVal.slice(pos, pos + sup.char.length) === sup.char
            ? rawVal.slice(0, pos) + rawVal.slice(pos + sup.char.length)
            : null;
        if (
          rawVal.length === sup.expectedValue.length + sup.char.length &&
          (stripAt(selPos) === sup.expectedValue || stripAt(sup.expectedCursor) === sup.expectedValue)
        ) {
          e.target.value = sup.expectedValue;
          moveFocusCursor(sup.expectedCursor);
          return;
        }
      }
      onChange(rawVal);
      syncCursorFromDom(e.currentTarget);
    },
    onClick: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => syncCursorFromDom(e.currentTarget),
    onSelect: (e: React.SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => syncCursorFromDom(e.currentTarget),
    onKeyDown: handleKeyDown,
    onKeyUp: handleKeyUp,
  };

  const padRight = showModeToggle ? "!pr-16" : "";

  return (
    <div className={`space-y-2 min-w-0 ${wrapperClassName}`}>
      <div className="relative">
        {multiline ? (
          <textarea
            {...sharedProps}
            rows={rows}
            className={`${className} ${padRight}`}
          />
        ) : (
          <input
            {...sharedProps}
            type="text"
            className={`${className} ${padRight}`}
          />
        )}
        {showModeToggle && !disabled && (
          <button
            type="button"
            data-testid={modeToggleTestId}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMode((m) => (m === "zh" ? "en" : "zh"))}
            title={
              mode === "zh"
                ? "Đang bật Bộ gõ Pinyin (中): gõ chữ Latinh ra chữ Hán · Bấm hoặc nhấn Shift để đổi sang chữ Latinh (英)"
                : "Đang bật Gõ chữ Latinh (英) · Bấm hoặc nhấn Shift để bật lại Bộ gõ Pinyin (中)"
            }
            aria-label={mode === "zh" ? "Chế độ gõ Tiếng Trung (中)" : "Chế độ gõ Latinh (英)"}
            className={`absolute right-2.5 ${multiline ? "top-2.5" : "top-1/2 -translate-y-1/2"} px-2 py-0.5 rounded-lg text-xs font-extrabold border transition select-none ${
              mode === "zh"
                ? "bg-primary text-on-primary border-primary shadow-sm"
                : "bg-bg-soft text-muted border-border hover:text-ink"
            }`}
          >
            {mode === "zh" ? "中" : "英"}
          </button>
        )}
      </div>

      {/* Thanh ứng viên Pinyin chuẩn bản xứ (Sogou / Microsoft Pinyin style) */}
      {trailing && imeResult && (
        <div
          className={`rounded-2xl border border-primary/35 bg-surface shadow-lg ${compactBar ? "p-2" : "p-2.5"} space-y-1.5 animate-pop`}
          data-testid={candidatesTestId}
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-extrabold tracking-wide text-primary font-mono truncate">
                {imeResult.segmented || trailing.token} ▸
              </span>
              <span className="hidden sm:inline text-[11px] text-muted">
                Space/1–5 chọn {totalPages > 1 ? "· -/= lật trang" : ""}
              </span>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1 shrink-0 text-xs">
                <button
                  type="button"
                  data-testid="ime-page-prev"
                  disabled={page === 0}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => flipPage(-1)}
                  aria-label="Trang ứng viên trước"
                  className="w-6 h-6 rounded-lg border border-border bg-bg-soft hover:border-primary disabled:opacity-35 grid place-items-center"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="text-[11px] font-bold text-muted tabular-nums px-1" data-testid="ime-page-indicator">
                  {page + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  data-testid="ime-page-next"
                  disabled={page >= totalPages - 1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => flipPage(1)}
                  aria-label="Trang ứng viên tiếp"
                  className="w-6 h-6 rounded-lg border border-border bg-bg-soft hover:border-primary disabled:opacity-35 grid place-items-center"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>

          {pageCandidates.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {pageCandidates.map((cand, idx) => (
                <button
                  key={`${cand.hanzi}-${page}-${idx}`}
                  type="button"
                  data-testid={`${candTestIdPrefix}${idx + 1}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyCandidate(cand)}
                  className={`rounded-xl border px-2.5 py-1.5 flex items-center gap-1.5 transition ${
                    idx === 0
                      ? "border-primary/60 bg-primary-soft/50 hover:bg-primary-soft"
                      : "border-border bg-bg hover:border-primary hover:bg-bg-soft"
                  }`}
                >
                  <span className="kbd !text-[11px] !h-5 !min-w-[1.3rem]">{idx + 1}</span>
                  <span className="han text-lg sm:text-xl font-bold leading-none">{dzh(cand.hanzi)}</span>
                </button>
              ))}
            </div>
          ) : dictionary === "loading" ? (
            <div role="status" className="text-xs text-muted px-1">Đang tải từ điển Pinyin…</div>
          ) : dictionary === "failed" ? (
            <div role="alert" className="text-sm text-muted px-1">
              Chưa tải được từ điển Pinyin.{" "}
              <button
                type="button"
                className="text-primary font-semibold underline"
                onMouseDown={e => e.preventDefault()}
                onClick={() => {
                  warmedRef.current = false;
                  ensureImeWarmed();
                  elRef.current?.focus();
                }}
              >Thử tải lại từ điển</button>
            </div>
          ) : (
            <div className="text-xs text-muted px-1">
              Chưa khớp chữ Hán nào — kiểm tra lại Pinyin (dùng “v” cho “ü” như nv, lv; hoặc bấm <b className="text-ink">Shift</b> để gõ chữ Latinh).
            </div>
          )}

          {imeResult.telexDetected && (
            <div className="text-[11px] text-gold bg-gold-soft/70 rounded-xl px-2.5 py-1 font-medium" data-testid="ime-telex-hint">
              💡 Phát hiện dấu Tiếng Việt (Unikey) — hệ thống vẫn tự dịch sang Pinyin cho bạn, nhưng chuyển Unikey sang <b>EN</b> sẽ gõ mượt nhất.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
