// Chỉ mục liên kết chéo 4 chiều: Từ vựng <-> Ngữ pháp <-> Giao tiếp <-> Bài đọc.
import grammar from "@/data/grammar-index.json";
import dialoguesIndex from "@/data/dialogues-index.json";
import readingIndex from "@/data/reading-index.json";

export interface GrammarLink {
  slug: string;
  title: string;
  titleZh: string;
  level: number;
  focus: string;
}

export interface DialogueLink {
  slug: string;
  title: string;
  titleZh: string;
  level: number;
  order: number;
}

export interface ReadingLink {
  slug: string;
  title: string;
  titleVi: string;
  level: number;
  topic: string;
}

// Từ Hán rất phổ thông xuất hiện trong công thức nhưng không phải chủ điểm riêng khi đứng lẻ trong từ khác
const GENERIC_CHARS = new Set(["字", "句", "的", "人", "事", "物"]);

function extractChineseTokens(text: string): string[] {
  const matches = text.match(/\p{Script=Han}+/gu) ?? [];
  return matches.filter((t) => t.length >= 1 && t.length <= 5 && !/^字句$/.test(t));
}

// Dựng bảng ánh xạ từ khóa chữ Hán -> danh sách chuyên đề ngữ pháp
const WORD_TO_GRAMMAR: Map<string, GrammarLink[]> = (() => {
  const map = new Map<string, GrammarLink[]>();
  const add = (kw: string, item: GrammarLink) => {
    if (!kw) return;
    const list = map.get(kw) ?? [];
    if (!list.some((x) => x.slug === item.slug)) {
      list.push(item);
      map.set(kw, list);
    }
  };

  for (const g of grammar) {
    const ref: GrammarLink = {
      slug: g.slug,
      title: g.title,
      titleZh: g.titleZh,
      level: g.level,
      focus: g.focus,
    };
    const titleTokens = [
      ...extractChineseTokens(g.titleZh.replace(/字句/g, "")),
      ...extractChineseTokens(g.title),
    ];
    for (const tk of titleTokens) {
      if (tk.length === 1 && GENERIC_CHARS.has(tk) && !g.titleZh.includes(`“${tk}”`) && !g.title.includes(` ${tk} `)) {
        continue;
      }
      add(tk, ref);
    }
    for (const st of g.structures) {
      for (const tk of extractChineseTokens(st)) {
        if (tk.length >= 2 || g.titleZh.includes(tk)) add(tk, ref);
      }
    }
  }
  return map;
})();

/** Tìm tối đa `limit` chuyên đề ngữ pháp gắn trực tiếp với từ vựng `hz` (giới hạn theo cấp độ `wordLevel` để người mới HSK 1 không bị gợi ý ngữ pháp HSK 5–6) */
export function grammarForWord(hz: string, wordLevel?: number, limit = 3): GrammarLink[] {
  const clean = hz.trim();
  if (!clean) return [];
  const maxLv = wordLevel ? Math.min(7, wordLevel + 1) : 7;
  const allow = (g: GrammarLink) => g.level <= maxLv;

  const exact = (WORD_TO_GRAMMAR.get(clean) ?? []).filter(allow);
  if (exact.length >= limit) return exact.slice(0, limit);

  const out = [...exact];
  // Chỉ so khớp thành tố khi bản thân từ đang tra có từ 2 chữ Hán trở lên (tránh chữ đơn "不" khớp nhầm vào "不免" HSK 5)
  if ([...clean].length >= 2) {
    for (const [kw, list] of WORD_TO_GRAMMAR.entries()) {
      if (out.length >= limit) break;
      if (kw.length >= 2 && (clean.includes(kw) || kw.includes(clean))) {
        for (const item of list) {
          if (!allow(item)) continue;
          if (!out.some((x) => x.slug === item.slug)) out.push(item);
          if (out.length >= limit) break;
        }
      }
    }
  }
  return out.slice(0, limit);
}

/** Trích các từ khóa chữ Hán tiêu biểu của một bài ngữ pháp để nối sang Từ điển & Đặt câu */
export function keywordsForGrammar(g: { title: string; titleZh: string; structures: string[] }): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  // Loại bỏ liên từ nối tiêu đề kiểu “A”与“B” / “A”和“B” để không nhận nhầm “与/和” thành từ khóa cấu trúc
  const cleanTitleZh = g.titleZh
    .replace(/[”"」]\s*[与和及或跟]\s*[“"「]/g, " ")
    .replace(/字句/g, "");
  const cleanTitle = g.title.replace(/[”"」]\s*[与和及或跟]\s*[“"「]/g, " ");
  const raw = [
    ...extractChineseTokens(cleanTitleZh),
    ...extractChineseTokens(cleanTitle),
    ...g.structures.flatMap(extractChineseTokens),
  ];
  for (const tk of raw) {
    if (GENERIC_CHARS.has(tk) && !g.titleZh.includes(`“${tk}”`)) continue;
    if (!seen.has(tk)) {
      seen.add(tk);
      out.push(tk);
    }
    if (out.length >= 6) break;
  }
  return out;
}

/** Gợi ý bài Giao tiếp phù hợp với cấp độ HSK & số thứ tự chặng */
export function dialoguesForLevel(level: number, chapterIndex = 0, limit = 2): DialogueLink[] {
  const targetLv = Math.min(6, Math.max(1, level));
  let pool = dialoguesIndex.filter((d) => d.level === targetLv);
  if (pool.length < limit) {
    pool = [...pool, ...dialoguesIndex.filter((d) => Math.abs(d.level - targetLv) === 1)];
  }
  if (!pool.length) return [];
  const out: DialogueLink[] = [];
  const start = (chapterIndex * limit) % pool.length;
  for (let i = 0; i < Math.min(limit, pool.length); i++) {
    const d = pool[(start + i) % pool.length];
    out.push({ slug: d.slug, title: d.title, titleZh: d.titleZh, level: d.level, order: d.order });
  }
  return out;
}

/** Gợi ý bài Đọc & Nghe phân cấp phù hợp với cấp độ HSK & số thứ tự chặng */
export function readingsForLevel(level: number, chapterIndex = 0, limit = 2): ReadingLink[] {
  const targetLv = Math.min(7, Math.max(1, level));
  let pool = readingIndex.filter((r) => r.level === targetLv);
  if (pool.length < limit) {
    pool = [...pool, ...readingIndex.filter((r) => Math.abs(r.level - targetLv) === 1)];
  }
  if (!pool.length) return [];
  const out: ReadingLink[] = [];
  const start = (chapterIndex * limit) % pool.length;
  for (let i = 0; i < Math.min(limit, pool.length); i++) {
    const r = pool[(start + i) % pool.length];
    out.push({ slug: r.slug, title: r.title, titleVi: r.titleVi, level: r.level, topic: r.topic });
  }
  return out;
}
