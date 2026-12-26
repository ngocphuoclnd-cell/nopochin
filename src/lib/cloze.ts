import type { Example } from "./types";

/** Chỉ che đúng vị trí được duyệt, không tự đoán từ chuỗi con khi dữ liệu cũ hoặc lỗi. */
export function clozeText(example: Example, word: string, blank: string) {
  const { at, zh } = example;
  if (!word || at === undefined || !Number.isInteger(at) || at < 0 || !zh.startsWith(word, at)) return;
  return zh.slice(0, at) + blank + zh.slice(at + word.length);
}
