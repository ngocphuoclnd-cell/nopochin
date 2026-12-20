/** Biểu đồ cao độ 5 bậc của thanh điệu (thang Chao) */
const CONTOURS: Record<number, [number, number][]> = {
  1: [[0, 5], [1, 5]],
  2: [[0, 3], [1, 5]],
  3: [[0, 2], [0.45, 1], [1, 4]],
  4: [[0, 5], [1, 1]],
  5: [[0.35, 2.5], [0.65, 2.5]],
};

export function ToneContour({ tones, width = 120, height = 70, highlight }: { tones: number[]; width?: number; height?: number; highlight?: boolean }) {
  const pad = 8;
  const segW = (width - pad * 2) / Math.max(1, tones.length);
  const y = (v: number) => pad + ((5 - v) / 4) * (height - pad * 2);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="max-w-full h-auto mx-auto" aria-hidden>
      {[1, 2, 3, 4, 5].map((v) => (
        <line key={v} x1={pad} x2={width - pad} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 3" />
      ))}
      {tones.map((t, i) => {
        const pts = CONTOURS[t] ?? CONTOURS[5];
        const d = pts.map(([px, py], j) => `${j ? "L" : "M"}${pad + i * segW + 6 + px * (segW - 12)},${y(py)}`).join(" ");
        return <path key={i} d={d} stroke={`var(--tone${t})`} strokeWidth={highlight ? 5 : 4} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
      })}
    </svg>
  );
}
