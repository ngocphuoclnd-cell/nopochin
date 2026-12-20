// Tiện ích pinyin: đổi số ↔ dấu, tách thanh điệu, so sánh đáp án.

const MARKS: Record<string, string[]> = {
  a: ["ā", "á", "ǎ", "à", "a"],
  e: ["ē", "é", "ě", "è", "e"],
  i: ["ī", "í", "ǐ", "ì", "i"],
  o: ["ō", "ó", "ǒ", "ò", "o"],
  u: ["ū", "ú", "ǔ", "ù", "u"],
  ü: ["ǖ", "ǘ", "ǚ", "ǜ", "ü"],
};

const MARKED_TO_BASE: Record<string, [string, number]> = {};
for (const [base, arr] of Object.entries(MARKS)) {
  arr.forEach((m, i) => { if (i < 4) MARKED_TO_BASE[m] = [base, i + 1]; });
}

/** "lv4" / "lu:4" / "nü3" -> "lǜ"/"nǚ"; "ma5" -> "ma" */
export function numToMark(syllable: string): string {
  const m = syllable.match(/^([a-zA-Züv:]+?)([1-5])?$/);
  if (!m) return syllable;
  let s = m[1].replace(/u:|v/g, "ü").replace(/U:|V/g, "Ü");
  const tone = Number(m[2] ?? 5);
  if (tone === 5 || tone === 0) return s;
  const lower = s.toLowerCase();
  let idx = -1;
  if (lower.includes("a")) idx = lower.indexOf("a");
  else if (lower.includes("e")) idx = lower.indexOf("e");
  else if (lower.includes("ou")) idx = lower.indexOf("o");
  else {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ("iouü".includes(lower[i])) { idx = i; break; }
    }
  }
  if (idx < 0) return s;
  const ch = lower[idx];
  let rep = MARKS[ch]?.[tone - 1] ?? ch;
  if (s[idx] !== ch) rep = rep.toUpperCase();
  s = s.slice(0, idx) + rep + s.slice(idx + 1);
  return s;
}

/** "ni3 hao3" -> "nǐ hǎo" */
export function numStringToMarks(s: string): string {
  return s.split(/\s+/).map(numToMark).join(" ");
}

/** Tách chuỗi pinyin viết liền (vd "nǐhǎo", "ni3hao3", "xuéxí") thành mảng âm tiết */
const UNSPACED_SYL_RE = /(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:[āáǎàaēéěèeīíǐìiōóǒòoūúǔùuǖǘǚǜüv:]+(?:ng|n|r)?|[1-5])/gi;

function splitRawSyllables(py: string): string[] {
  const parts = py.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    // Nếu có số thanh dính liền ("ni3hao3")
    if (/[1-5]/.test(part) && !/[1-5]$/.test(part)) {
      const sp = part.replace(/([a-züv:][1-5])/gi, "$1 ").trim().split(/\s+/);
      out.push(...sp);
      continue;
    }
    // Đếm số dấu thanh Unicode — nếu > 1 nghĩa là nhiều âm tiết bị dính liền
    let markCount = 0;
    for (const ch of part.toLowerCase()) {
      if (MARKED_TO_BASE[ch]) markCount++;
    }
    if (markCount > 1) {
      // Tách bằng quy tắc âm tiết tiếng Trung (ưu tiên dấu thanh nằm trong âm tiết)
      const matched: string[] = [];
      let rest = part;
      const re = /^((?:zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(?:i|u|ü|v)?[āáǎàaēéěèeīíǐìiōóǒòoūúǔùuǖǘǚǜü]+(?:(?:ng)(?![āáǎàaēéěèeīíǐìiōóǒòoūúǔùuǖǘǚǜü])|(?:n)(?![āáǎàaēéěèeīíǐìiōóǒòoūúǔùuǖǘǚǜü])|(?:r)(?![āáǎàaēéěèeīíǐìiōóǒòoūúǔùuǖǘǚǜü]))?)/i;
      while (rest.length > 0) {
        const m = rest.match(re);
        if (!m || !m[1]) {
          matched.push(rest);
          break;
        }
        matched.push(m[1]);
        rest = rest.slice(m[1].length);
      }
      out.push(...matched);
      continue;
    }
    out.push(part);
  }
  return out;
}

/** "nǐ hǎo" -> [3, 3]; "ni3 hao3" -> [3,3]; "nǐhǎo" -> [3, 3] */
export function tonesOf(py: string): number[] {
  return splitRawSyllables(py).map((syl) => {
    const n = syl.match(/([1-5])$/);
    if (n) return Number(n[1]);
    for (const ch of syl.toLowerCase()) {
      const t = MARKED_TO_BASE[ch];
      if (t) return t[1];
    }
    return 5;
  });
}

/** bỏ dấu thanh: "nǚ" -> "nü" */
export function stripTones(py: string): string {
  let out = "";
  for (const ch of py) {
    const lower = ch.toLowerCase();
    const t = MARKED_TO_BASE[lower];
    out += t ? (ch === lower ? t[0] : t[0].toUpperCase()) : ch;
  }
  return out;
}

/** chuẩn hóa để so sánh: chữ thường, ü->v, bỏ khoảng trắng và dấu câu, giữ số thanh */
export function toNumeric(py: string): string {
  return splitRawSyllables(py)
    .map((syl) => {
      if (/[1-5]$/.test(syl)) return syl;
      const t = tonesOf(syl)[0];
      const base = stripTones(syl);
      return t === 5 ? base : base + t;
    })
    .join(" ")
    .toLowerCase()
    .replace(/ü|u:/g, "v");
}

const squash = (s: string) => s.toLowerCase().replace(/ü|u:/g, "v").replace(/[^a-z0-9]/g, "");

export type PinyinCheck = "exact" | "tone-wrong" | "wrong";

/**
 * Kiểm tra pinyin người học gõ. Chấp nhận: "ni3hao3", "nǐ hǎo", "ni3 hao3".
 * Nếu người học gõ không có số/dấu thì chỉ kiểm tra phần chữ (tone-wrong nếu đúng chữ).
 */
export function checkPinyin(input: string, answerPy: string): PinyinCheck {
  const ansNum = squash(toNumeric(answerPy)).replace(/5/g, "");
  const ansBase = squash(stripTones(answerPy));
  const inNum = squash(toNumeric(input.replace(/([a-zü])([1-5])/gi, "$1$2 "))).replace(/5/g, "");
  if (inNum === ansNum) return "exact";
  const inBase = squash(stripTones(input)).replace(/[0-9]/g, "");
  if (inBase === ansBase) return "tone-wrong";
  return "wrong";
}

/** tách pinyin có dấu thành mảng âm tiết kèm thanh để tô màu */
export function syllablesWithTones(py: string): { s: string; t: number }[] {
  return splitRawSyllables(py).map((s) => ({ s, t: tonesOf(s)[0] }));
}

export { UNSPACED_SYL_RE };

export const TONE_NAMES = ["", "Thanh 1 (ngang)", "Thanh 2 (sắc)", "Thanh 3 (hỏi)", "Thanh 4 (huyền-nặng)", "Thanh nhẹ"];

/** Các từ lặp AA giữ nguyên thanh gốc ở âm tiết thứ hai (phó từ, danh từ phân phối, tính từ lặp) */
export const AA_KEEP_TONE = new Set([
  "天天", "年年", "日日", "月月", "夜夜", "人人", "家家", "户户", "处处", "事事",
  "时时", "刻刻", "步步", "次次", "层层", "代代", "句句", "字字", "声声", "点点",
  "常常", "往往", "渐渐", "慢慢", "好好", "大大", "小小", "高高", "远远", "早早",
  "明明", "偏偏", "恰恰", "仅仅", "纷纷", "默默", "悄悄", "暗暗", "深深", "紧紧",
]);

/** Chuẩn hóa thanh nhẹ ở âm tiết thứ 2 cho từ lặp AA (động từ lặp / danh từ xưng hô thân mật: 看看 → kàn kan, 妈妈 → mā ma, 谢谢 → xiè xie) */
export function redupNeutralPinyin(hz: string, py: string): string {
  const chars = [...hz.trim()];
  if (chars.length !== 2 || chars[0] !== chars[1] || AA_KEEP_TONE.has(hz.trim())) return py;
  const syls = py.trim().split(/\s+/);
  if (syls.length !== 2) return py;
  return `${syls[0]} ${stripTones(syls[1])}`;
}
