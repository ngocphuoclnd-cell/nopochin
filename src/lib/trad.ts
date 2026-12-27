import s2tData from "@/data/s2t.json";

const PHRASE_OVERRIDES: Record<string, string> = {
  这只猫: "這隻貓",
  哪只狗: "哪隻狗",
  两只耳朵: "兩隻耳朵",
  表面: "表面",
  表示: "表示",
  表达: "表達",
  表现: "表現",
  表明: "表明",
  表决: "表決",
  表格: "表格",
  发表: "發表",
  代表: "代表",
  复合: "複合",
  复合型: "複合型",
  复杂: "複雜",
  复制: "複製",
  复习: "複習",
};

const PHRASES: Record<string, string> = { ...s2tData.phrases, ...PHRASE_OVERRIDES };
const CHARS: Record<string, string> = s2tData.chars;

let t2sCache: Record<string, string> | null = null;
function getT2S(): Record<string, string> {
  if (t2sCache) return t2sCache;
  const map: Record<string, string> = {};
  for (const [simp, trad] of Object.entries(CHARS)) {
    if (simp !== trad && !map[trad]) map[trad] = simp;
  }
  for (const [simp, trad] of Object.entries(PHRASES)) {
    const sc = [...simp];
    const tc = [...trad];
    if (sc.length === tc.length) {
      sc.forEach((sCh, i) => {
        if (sCh !== tc[i] && !map[tc[i]]) map[tc[i]] = sCh;
      });
    }
  }
  t2sCache = map;
  return map;
}

/** Chuyển chuỗi tiếng Trung Giản thể sang Phồn thể chuẩn thông dụng (ưu tiên cụm từ đa tự như 頭髮, 以後, 時間). */
export function toTraditional(text: string): string {
  if (!text) return text;
  const chars = [...text];
  const out: string[] = [];
  let i = 0;
  while (i < chars.length) {
    let matched = false;
    const maxLen = Math.min(6, chars.length - i);
    for (let len = maxLen; len >= 2; len--) {
      const sub = chars.slice(i, i + len).join("");
      const hit = PHRASES[sub];
      if (hit) {
        out.push(hit);
        i += len;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const c = chars[i];
      out.push(CHARS[c] ?? c);
      i++;
    }
  }
  return out.join("");
}

/** Chuyển sơ bộ chuỗi chữ Phồn thể về Giản thể để so khớp đáp án linh hoạt (vd: 學習 ↔ 学习). */
export function toSimplified(text: string): string {
  if (!text) return text;
  const map = getT2S();
  return [...text].map((c) => map[c] ?? c).join("");
}

export function displayZh(text: string, traditional: boolean): string {
  return traditional ? toTraditional(text) : text;
}

const normPunct = (s: string) => s.replace(/[\s，。！？、；：,.!?;:（）()“”‘’"'　]/g, "");

/** So sánh 2 chuỗi chữ Hán bỏ qua dấu câu/khoảng trắng và chấp nhận cả Giản thể lẫn Phồn thể tương đương. */
export function equivHanzi(a: string, b: string): boolean {
  const na = normPunct(a);
  const nb = normPunct(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (toTraditional(na) === toTraditional(nb)) return true;
  return toSimplified(na) === toSimplified(nb);
}
