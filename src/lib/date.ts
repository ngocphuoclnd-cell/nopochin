/** Khóa ngày theo giờ địa phương: "2026-12-19" */
export function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function dayDiff(a: string, b: string): number {
  const pa = a.split("-").map(Number);
  const pb = b.split("-").map(Number);
  const da = new Date(pa[0], pa[1] - 1, pa[2]).getTime();
  const db = new Date(pb[0], pb[1] - 1, pb[2]).getTime();
  return Math.round((db - da) / 86400000);
}

/** 7 ngày của tuần hiện tại (T2 -> CN) */
export function currentWeek(d: Date = new Date()): { key: string; label: string; isToday: boolean }[] {
  const dow = (d.getDay() + 6) % 7; // 0 = T2
  const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const today = todayKey(d);
  return labels.map((label, i) => {
    const dt = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow + i);
    const key = todayKey(dt);
    return { key, label, isToday: key === today };
  });
}
