"use client";
import { currentWeek, todayKey } from "@/lib/date";
import { Flame } from "lucide-react";

export const BAMBOO_STAGES = [
  { xp: 0, name: "Mầm đất", han: "种" },
  { xp: 100, name: "Măng non", han: "笋" },
  { xp: 500, name: "Lên đốt", han: "节" },
  { xp: 1500, name: "Ra cành", han: "枝" },
  { xp: 4000, name: "Xanh lá", han: "叶" },
  { xp: 10000, name: "Rừng trúc", han: "林" },
];

export function stageOf(xp: number) {
  let i = 0;
  BAMBOO_STAGES.forEach((s, idx) => { if (xp >= s.xp) i = idx; });
  const next = BAMBOO_STAGES[i + 1];
  const pct = next ? (xp - BAMBOO_STAGES[i].xp) / (next.xp - BAMBOO_STAGES[i].xp) : 1;
  return { index: i, stage: BAMBOO_STAGES[i], next, pct };
}

/** Cây trúc lớn dần theo XP (6 giai đoạn) */
export function BambooArt({ stage }: { stage: number }) {
  const segs = [0, 1, 2, 3, 5, 6][stage];
  const segH = 22;
  return (
    <svg viewBox="0 0 160 180" className="w-full h-full" aria-hidden>
      <ellipse cx="80" cy="168" rx="60" ry="8" fill="var(--gold)" opacity=".25" />
      <path d="M40 168 Q80 150 120 168" fill="var(--bg-soft)" />
      {stage === 0 && <ellipse cx="80" cy="160" rx="9" ry="6" fill="#8b5e3c" />}
      {stage >= 1 && stage < 2 && <path d="M72 165 L80 128 L88 165 Z" fill="#7a9a4a" stroke="#5b7a33" strokeWidth="1.5" />}
      {Array.from({ length: segs }).map((_, i) => {
        const y = 165 - (i + 1) * segH;
        return (
          <g key={i}>
            <rect x="73" y={y} width="14" height={segH - 2} rx="5" fill="var(--jade)" />
            <rect x="72" y={y + segH - 4} width="16" height="4" rx="2" fill="#2f6e61" />
          </g>
        );
      })}
      {stage >= 3 && (
        <g stroke="#2f6e61" strokeWidth="2.5" fill="none" strokeLinecap="round">
          <path d="M87 110 Q105 98 118 100" />
          <path d="M73 88 Q55 76 42 80" />
          {stage >= 5 && <path d="M87 50 Q108 38 122 44" />}
        </g>
      )}
      {stage >= 4 && (
        <g fill="var(--jade)">
          {[[118, 100, 20], [42, 80, -200], [104, 96, 40], [52, 76, -160], [86, 28, -70], [74, 30, -110]].map(([x, y, r], i) => (
            <ellipse key={i} cx={x} cy={y} rx="14" ry="4.5" transform={`rotate(${r} ${x} ${y})`} opacity=".9" />
          ))}
          {stage >= 5 && [[122, 44, 15], [110, 40, 50], [128, 52, -10]].map(([x, y, r], i) => (
            <ellipse key={"b" + i} cx={x} cy={y} rx="13" ry="4" transform={`rotate(${r} ${x} ${y})`} />
          ))}
        </g>
      )}
      {stage >= 5 && (
        <g opacity=".55">
          <rect x="28" y="96" width="9" height="70" rx="4" fill="var(--jade)" />
          <rect x="124" y="110" width="9" height="56" rx="4" fill="var(--jade)" />
        </g>
      )}
    </svg>
  );
}

export function StreakWeek({ xpByDay, streak }: { xpByDay: Record<string, number>; streak: number }) {
  const week = currentWeek();
  const today = todayKey();
  return (
    <div>
      <div className="flex items-center gap-3">
        <Flame className={streak > 0 ? "text-primary" : "text-muted"} size={30} />
        <div>
          <div className="text-2xl font-extrabold leading-none">{streak} <span className="text-sm font-semibold">ngày học liên tiếp</span></div>
          <div className="text-xs text-muted mt-1">Học một bài hoặc ôn vài thẻ mỗi ngày để giữ lửa.</div>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2 mt-4">
        {week.map((d) => {
          const done = (xpByDay[d.key] ?? 0) > 0;
          const future = d.key > today;
          return (
            <div key={d.key} className="flex flex-col items-center gap-1">
              <span className={`text-[11px] font-semibold ${d.isToday ? "text-primary" : "text-muted"}`}>{d.label}</span>
              <span
                className={`w-8 h-8 rounded-full grid place-items-center text-sm ${done ? "bg-primary text-on-primary" : future ? "bg-bg-soft" : "bg-bg-soft"} ${d.isToday && !done ? "border-2 border-dashed border-gold" : ""}`}
              >
                {done ? "火" : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function GoalRing({ value, goal }: { value: number; goal: number }) {
  const pct = Math.min(1, value / goal);
  const r = 34, c = 2 * Math.PI * r;
  return (
    <div className="relative w-24 h-24">
      <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
        <circle cx="40" cy="40" r={r} stroke="var(--bg-soft)" strokeWidth="8" fill="none" />
        <circle cx="40" cy="40" r={r} stroke="var(--gold)" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: "stroke-dashoffset .6s" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">
        <div>
          <div className="text-base font-extrabold">{value}</div>
          <div className="text-[9px] text-muted whitespace-nowrap">/ {goal} XP</div>
        </div>
      </div>
    </div>
  );
}
