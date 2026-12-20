// Đọc số, giá tiền, số điện thoại, giờ, ngày tháng bằng tiếng Trung (giản thể).

const DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const PY_DIGITS = ["líng", "yī", "èr", "sān", "sì", "wǔ", "liù", "qī", "bā", "jiǔ"];

/** 0..9999 */
function section(n: number, colloquial: boolean): string {
  const units = ["", "十", "百", "千"];
  const d = String(n).padStart(4, "0").split("").map(Number); // [千,百,十,个]
  let out = "";
  let zero = false;
  for (let i = 0; i < 4; i++) {
    const v = d[i];
    const unit = units[3 - i];
    if (v === 0) {
      if (out) zero = true;
      continue;
    }
    if (zero) { out += "零"; zero = false; }
    let digit = DIGITS[v];
    // 两 trước 百/千 trong khẩu ngữ (两百, 两千)
    if (v === 2 && colloquial && (unit === "百" || unit === "千")) digit = "两";
    out += digit + unit;
  }
  return out;
}

/**
 * Số nguyên -> chữ Hán. 10 -> 十, 12 -> 十二, 110 -> 一百一十, 10086 -> 一万零八十六, 2 0000 0000 -> 两亿
 */
export function toChinese(n: number, colloquial = true): string {
  if (!Number.isFinite(n) || n < 0) throw new Error("Chỉ hỗ trợ số nguyên không âm");
  n = Math.floor(n);
  if (n === 0) return "零";
  const yi = Math.floor(n / 1e8);
  const wan = Math.floor((n % 1e8) / 1e4);
  const rest = n % 1e4;
  let out = "";
  if (yi) out += section(yi, colloquial).replace(/^二$/, colloquial ? "两" : "二") + "亿";
  if (wan) {
    if (yi && wan < 1000) out += "零";
    out += section(wan, colloquial).replace(/^二$/, colloquial ? "两" : "二") + "万";
  } else if (yi && rest) out += "零";
  if (rest) {
    if ((yi || wan) && rest < 1000 && !out.endsWith("零")) out += "零";
    out += section(rest, colloquial);
  }
  // 一十 ở đầu -> 十 (cho mọi bậc số: 10->十, 12->十二, 120000->十二万)
  out = out.replace(/^一十/, "十");
  return out;
}

/** Các cách đọc được chấp nhận (chấp nhận cả tổ hợp trộn 二/两 trước 百, 千, 万) */
export function acceptedReadings(n: number): string[] {
  const base = [...new Set([toChinese(n, true), toChinese(n, false)])];
  const expanded = new Set<string>(base);
  for (const r of base) {
    expanded.add(r.replace(/两([百千万亿])/g, "二$1"));
    expanded.add(r.replace(/二([百千万亿])/g, "两$1"));
    // Hỗ trợ giữ 1 vị trí 两 + 1 vị trí 二 (vd 两千二百)
    if (r.includes("两千两百")) expanded.add(r.replace("两千两百", "两千二百"));
    if (r.includes("二千二百")) expanded.add(r.replace("二千二百", "两千二百"));
  }
  return [...expanded];
}

/** Số điện thoại: đọc từng chữ số, 1 đọc 幺 (yāo) */
export function phoneToChinese(phone: string): string {
  return phone.replace(/\D/g, "").split("").map((c) => (c === "1" ? "幺" : DIGITS[Number(c)])).join("");
}

export function phoneToPinyin(phone: string): string {
  return phone.replace(/\D/g, "").split("").map((c) => (c === "1" ? "yāo" : PY_DIGITS[Number(c)])).join(" ");
}

/** Giá tiền khẩu ngữ: 12.5 -> 十二块五, 2.5 -> 两块五, 0.8 -> 八毛, 9.99 -> 十块 */
export function priceToChinese(amount: number): string {
  const totalJiao = Math.round(amount * 10);
  const yuan = Math.floor(totalJiao / 10);
  const jiao = totalJiao % 10;
  if (!yuan) return `${toChinese(jiao)}毛`;
  const yuanStr = yuan === 2 ? "两" : toChinese(yuan);
  return `${yuanStr}块${jiao ? toChinese(jiao) : ""}`;
}

/** Giờ: 2:30 -> 两点半, 8:15 -> 八点一刻, 9:05 -> 九点零五分, 14:45 -> 下午两点四十五(分) */
export function timeToChinese(h: number, m: number, withPeriod = false): string {
  const period = !withPeriod ? "" : h < 6 ? "凌晨" : h < 12 ? "上午" : h < 13 ? "中午" : h < 18 ? "下午" : "晚上";
  const h12 = withPeriod && h > 12 ? h - 12 : h;
  const hour = h12 === 2 ? "两" : toChinese(h12);
  let min = "";
  if (m === 0) min = "";
  else if (m === 30) min = "半";
  else if (m === 15) min = "一刻";
  else if (m < 10) min = `零${toChinese(m)}分`;
  else min = `${toChinese(m)}分`;
  return `${period}${hour}点${min}`;
}

const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

/** Ngày: 2026-12-19 -> 二〇二六年十二月十九号，星期六 */
export function dateToChinese(d: Date, withWeekday = true): string {
  const year = String(d.getFullYear()).split("").map((c) => (c === "0" ? "〇" : DIGITS[Number(c)])).join("");
  const s = `${year}年${toChinese(d.getMonth() + 1)}月${toChinese(d.getDate())}号`;
  return withWeekday ? `${s}，星期${WEEK[d.getDay()]}` : s;
}

/** Chuyển cách đọc chữ Hán về số (hỗ trợ cả khẩu ngữ rút gọn: "一百二" -> 120, "两千五" -> 2500, "三万六" -> 36000) */
export function chineseToNumber(s: string): number | null {
  const clean = s.trim();
  if (!clean) return null;
  const map: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 幺: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const unit: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
  const big: Record<string, number> = { 万: 1e4, 亿: 1e8 };
  let total = 0, sectionVal = 0, num = 0;
  let lastUnit = 0;
  let sawZero = false;
  for (const c of clean) {
    if (c in map) {
      if (map[c] === 0) sawZero = true;
      num = map[c];
    } else if (c in unit) {
      sectionVal += (num || 1) * unit[c];
      lastUnit = unit[c];
      num = 0;
      sawZero = false;
    } else if (c in big) {
      total += (sectionVal + num) * big[c];
      lastUnit = big[c];
      sectionVal = 0;
      num = 0;
      sawZero = false;
    } else return null;
  }
  // Nói tắt khẩu ngữ: chữ số cuối ngay sau 百/千/万/亿 (không có 零 đứng trước) -> nhân 1/10 đơn vị đó
  if (num > 0 && !sawZero && lastUnit >= 100) {
    return total + sectionVal + num * (lastUnit / 10);
  }
  return total + sectionVal + num;
}
