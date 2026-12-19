import levelsJson from "@/data/levels.json";
import type { LevelMeta } from "@/lib/types";

export const LEVELS = levelsJson as LevelMeta[];
export const levelLabel = (lv: number) => (lv === 7 ? "HSK 7–9" : `HSK ${lv}`);
export const lessonId = (level: number, index: number) => `h${level}-l${String(index).padStart(3, "0")}`;
export const CHAPTER_SIZE = 10;
export const chapterKey = (level: number, chapter: number) => `c:h${level}-${chapter}`;

export const LEVEL_COLORS: Record<number, string> = {
  1: "#c0392b",
  2: "#d35400",
  3: "#b7950b",
  4: "#3e8e7e",
  5: "#2471a3",
  6: "#6c3483",
  7: "#2a211c",
};

export const POS_VI: Record<string, string> = {
  n: "danh từ", nr: "tên người", ns: "địa danh", nt: "tổ chức", nz: "danh từ riêng", nx: "chuỗi ký tự",
  v: "động từ", vd: "động từ", vn: "động danh từ", vg: "động từ",
  a: "tính từ", ad: "tính từ", an: "tính từ", ag: "tính từ", b: "tính từ",
  d: "phó từ", dg: "phó từ", r: "đại từ", rg: "đại từ", m: "số từ", q: "lượng từ",
  p: "giới từ", c: "liên từ", u: "trợ từ", e: "thán từ", y: "trợ từ ngữ khí", o: "từ tượng thanh",
  f: "phương vị từ", s: "từ chỉ nơi chốn", t: "từ chỉ thời gian", tg: "từ chỉ thời gian",
  i: "thành ngữ", l: "cụm cố định", j: "viết tắt", h: "tiền tố", k: "hậu tố", g: "ngữ tố", x: "khác",
};

export const posLabel = (pos?: string[]) => (pos?.length ? [...new Set(pos.map((p) => POS_VI[p] ?? p))].slice(0, 2).join(" · ") : "");
