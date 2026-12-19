/** Từ khó: thẻ bị quên nhiều lần (lapses) */
import type { StoredCard } from "@/lib/srs";

export function hardItems(cards: Record<string, StoredCard>, minLapses = 3, limit = 50): string[] {
  return Object.entries(cards)
    .filter(([, c]) => c.lapses >= minLapses)
    .sort((a, b) => b[1].lapses - a[1].lapses || a[1].stability - b[1].stability)
    .slice(0, limit)
    .map(([k]) => k);
}

/** Lưới hoạt động `weeks` tuần, kết thúc ở tuần hiện tại (cột = tuần, hàng = T2..CN) */
export function heatmapDays(weeks: number, today = new Date()): { key: string; future: boolean }[][] {
  const dow = (today.getDay() + 6) % 7;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow - (weeks - 1) * 7);
  const cols: { key: string; future: boolean }[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: { key: string; future: boolean }[] = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      col.push({ key, future: dt > today });
    }
    cols.push(col);
  }
  return cols;
}
