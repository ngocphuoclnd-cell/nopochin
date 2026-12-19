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
  // 一十 ở đầu -> 十 (10–19)
  if (n >= 10 && n < 20) out = out.replace(/^一十/, "十");
  return out;
}

/** Các cách đọc được chấp nhận (二/两 đều đúng) */
export function acceptedReadings(n: number): string[] {
  return [...new Set([toChinese(n, true), toChinese(n, false)])];
}

/** Số điện thoại: đọc từng chữ số, 1 đọc 幺 (yāo) */
export function phoneToChinese(phone: string): string {
  return phone.replace(/\D/g, "").split("").map((c) => (c === "1" ? "幺" : DIGITS[Number(c)])).join("");
}

export function phoneToPinyin(phone: string): string {
  return phone.replace(/\D/g, "").split("").map((c) => (c === "1" ? "yāo" : PY_DIGITS[Number(c)])).join(" ");
}

/** Giá tiền khẩu ngữ: 12.5 -> 十二块五, 0.8 -> 八毛, 30 -> 三十块 */
export function priceToChinese(amount: number): string {
  const yuan = Math.floor(amount + 1e-9);
  const jiao = Math.round((amount - yuan) * 10);
  if (!yuan) return `${toChinese(jiao)}毛`;
  return `${toChinese(yuan)}块${jiao ? toChinese(jiao) : ""}`;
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

/** Chuyển cách đọc chữ Hán về số (để chấm khi người học gõ chữ Hán) */
export function chineseToNumber(s: string): number | null {
  const map: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 幺: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const unit: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
  const big: Record<string, number> = { 万: 1e4, 亿: 1e8 };
  let total = 0, sectionVal = 0, num = 0;
  for (const c of s) {
    if (c in map) num = map[c];
    else if (c in unit) { sectionVal += (num || 1) * unit[c]; num = 0; }
    else if (c in big) { total += (sectionVal + num) * big[c]; sectionVal = 0; num = 0; }
    else return null;
  }
  return total + sectionVal + num;
}
