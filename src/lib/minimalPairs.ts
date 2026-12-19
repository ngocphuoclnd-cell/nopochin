// Sinh câu hỏi luyện cặp âm dễ nhầm từ bảng âm tiết (syllables.json).

export interface PairGroup { id: string; label: string; tip: string; rules: [RegExp, string, string][] }

/** mỗi rule: [mẫu áp vào âm tiết A, chuỗi thay A->B] — sinh âm tiết B từ A */
export const PAIR_GROUPS: PairGroup[] = [
  { id: "z-zh", label: "z / zh", tip: "z: đầu lưỡi thẳng chạm sau răng cửa (như “ch” nhẹ). zh: cong lưỡi lên ngạc cứng (như “tr” cong hơn).", rules: [[/^z(?!h)/, "z", "zh"]] },
  { id: "c-ch", label: "c / ch", tip: "c: “ts” bật hơi, lưỡi thẳng. ch: cong lưỡi + bật hơi mạnh.", rules: [[/^c(?!h)/, "c", "ch"]] },
  { id: "s-sh", label: "s / sh", tip: "s ≈ “x” tiếng Việt (lưỡi thẳng). sh: cong lưỡi, gần “s” giọng Nam.", rules: [[/^s(?!h)/, "s", "sh"]] },
  { id: "j-q", label: "j / q", tip: "Cùng vị trí mặt lưỡi; q bật hơi mạnh (đặt tờ giấy trước miệng sẽ rung), j không bật hơi.", rules: [[/^j/, "j", "q"]] },
  { id: "q-x", label: "q / x", tip: "q: tắc rồi xát, bật hơi. x: chỉ xát nhẹ, không tắc.", rules: [[/^q/, "q", "x"]] },
  { id: "n-l", label: "n / l", tip: "n: hơi ra mũi (bịt mũi sẽ thấy khác). l: hơi ra hai bên lưỡi. Người miền Bắc hay lẫn.", rules: [[/^n/, "n", "l"]] },
  { id: "an-ang", label: "an / ang", tip: "-n: đầu lưỡi chạm lợi trên, kết thúc gọn. -ng: cuống lưỡi nâng, âm vang ra mũi.", rules: [[/an$/, "an", "ang"]] },
  { id: "en-eng", label: "en / eng", tip: "en ≈ “ân”, eng ≈ “âng”.", rules: [[/en$/, "en", "eng"]] },
  { id: "in-ing", label: "in / ing", tip: "in ≈ “in”, ing ≈ “inh”. Rất hay nhầm — nghe phần đuôi âm.", rules: [[/in$/, "in", "ing"]] },
  { id: "u-v", label: "u / ü", tip: "ü: giữ lưỡi như đọc “i” rồi tròn môi (gần “uy” đọc liền). Chỉ phân biệt sau n, l.", rules: [[/^([nl])u$/, "u", "v"]] },
  { id: "b-p", label: "b / p (bật hơi)", tip: "b ≈ “p” Việt không bật hơi; p bật hơi mạnh. Tương tự d/t, g/k.", rules: [[/^b/, "b", "p"], [/^d/, "d", "t"], [/^g/, "g", "k"]] },
];

export interface PairItem { a: string; b: string; tone: string; charA: string; charB: string }

/** tất cả cặp (A,B) cùng thanh mà cả hai đều có chữ đại diện */
export function buildPairs(syl: Record<string, Record<string, string>>, group: PairGroup): PairItem[] {
  const out: PairItem[] = [];
  for (const a of Object.keys(syl)) {
    for (const [re, from, to] of group.rules) {
      if (!re.test(a)) continue;
      const b = group.id === "u-v" ? a.replace(/u$/, "v") : from.length && a.startsWith(from) && re.source.startsWith("^") ? to + a.slice(from.length) : a.slice(0, a.length - from.length) + to;
      if (b === a || !syl[b]) continue;
      for (const t of ["1", "2", "3", "4"]) {
        const ca = syl[a][t], cb = syl[b][t];
        if (ca && cb) out.push({ a, b, tone: t, charA: ca, charB: cb });
      }
    }
  }
  return out;
}

/** hiển thị âm tiết (v -> ü) */
export const showSyl = (s: string) => s.replace(/v/g, "ü");
