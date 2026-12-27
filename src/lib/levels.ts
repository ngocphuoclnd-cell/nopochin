import levelsJson from "@/data/levels.json";
import type { LevelData, LevelMeta } from "@/lib/types";
import type { LessonProgress } from "@/store/progress";

export function isUnlocked(lessons: Record<string, LessonProgress>, levelData: LevelData, idx: number, skipped: boolean) {
  if (idx === 1 || skipped) return true;
  const prev = levelData.lessons[idx - 2];
  return !!lessons[prev.id]?.passed;
}

export const LEVELS = levelsJson as LevelMeta[];
export const levelLabel = (lv: number) => (lv === 7 ? "HSK 7–9" : `HSK ${lv}`);
export const lessonId = (level: number, index: number) => `h${level}-l${String(index).padStart(3, "0")}`;
export const CHAPTER_SIZE = 10;
export const chapterKey = (level: number, chapter: number) => `c:h${level}-${chapter}`;

export const LEVEL_COLORS: Record<number, string> = {
  1: "var(--lv1)",
  2: "var(--lv2)",
  3: "var(--lv3)",
  4: "var(--lv4)",
  5: "var(--lv5)",
  6: "var(--lv6)",
  7: "var(--lv7)",
};

export const LEVEL_TEXT_COLORS: Record<number, string> = {
  1: "var(--lv1-fg)",
  2: "var(--lv2-fg)",
  3: "var(--lv3-fg)",
  4: "var(--lv4-fg)",
  5: "var(--lv5-fg)",
  6: "var(--lv6-fg)",
  7: "var(--lv7-fg)",
};

export const POS_VI: Record<string, string> = {
  n: "danh từ", nr: "tên người", ns: "địa danh", nt: "tổ chức", nz: "danh từ riêng", nx: "chuỗi ký tự",
  v: "động từ", vd: "động từ", vn: "động danh từ", vg: "động từ",
  a: "tính từ", ad: "tính từ", an: "tính từ", ag: "tính từ", b: "tính từ",
  d: "phó từ", dg: "phó từ", r: "đại từ", rg: "đại từ", m: "số từ", q: "lượng từ",
  p: "giới từ", c: "liên từ", u: "trợ từ", e: "thán từ", y: "trợ từ ngữ khí", o: "từ tượng thanh",
  f: "phương vị từ", s: "từ chỉ nơi chốn", t: "từ chỉ thời gian", tg: "từ chỉ thời gian",
  z: "từ chỉ trạng thái", qv: "động lượng từ", qt: "lượng từ thời gian", mq: "cụm số lượng",
  cc: "liên từ đẳng lập", Mg: "ngữ tố số từ", Rg: "ngữ tố đại từ",
  i: "thành ngữ", l: "cụm cố định", j: "viết tắt", h: "tiền tố", k: "hậu tố", g: "ngữ tố", x: "khác",
};

export const posLabel = (pos?: string[]) => (pos?.length ? [...new Set(pos.map((p) => Object.hasOwn(POS_VI, p) ? POS_VI[p] : "").filter(Boolean))].slice(0, 2).join(" · ") : "");

// The final lesson absorbs the remainder, including groups smaller than five.
export function wordsInLesson(level: number, index: number) {
  const meta = LEVELS.find(m => m.level === level);
  if (!meta || index < 1 || index > meta.lessonCount) return 0;
  return index === meta.lessonCount ? meta.wordCount - (index - 1) * 10 : 10;
}
