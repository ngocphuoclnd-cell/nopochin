// Tách tần số giọng nói cơ bản F0 (McLeod Pitch Method / NSDF) & chấm đường cao độ 4 thanh điệu + biến điệu cụm 2–3 âm tiết.
// Chạy 100% trên trình duyệt, không tải mô hình nặng, 0% CPU khi không bấm thu âm.

export interface PitchResult {
  points: [number, number][]; // [t chuẩn hóa 0..1, bậc cao độ Chao 1..5]
  detectedTone: 1 | 2 | 3 | 4 | null;
  score: number;              // 0..100
  feedbackVi: string;
  meanHz: number;
}

export type SpokenTone = 1 | 2 | 3 | 4 | 5; // 5 = thanh nhẹ (轻声)

export interface SandhiPhrase {
  id: string;
  zh: string;
  rawPy: string;
  spokenPy: string;
  meaningVi: string;
  rawTones: SpokenTone[];
  spokenTones: SpokenTone[];
  ruleVi: string;
}

export interface PhraseSegmentScore {
  index: number;
  targetTone: SpokenTone;
  score: number;
  ok: boolean;
}

export interface PhrasePitchResult {
  points: [number, number][];
  segments: PhraseSegmentScore[];
  score: number;
  feedbackVi: string;
  meanHz: number;
}

export const SANDHI_PHRASES: SandhiPhrase[] = [
  {
    id: "nihao",
    zh: "你好",
    rawPy: "nǐ hǎo (3 + 3)",
    spokenPy: "ní hǎo (2 + 3)",
    meaningVi: "Xin chào",
    rawTones: [3, 3],
    spokenTones: [2, 3],
    ruleVi: "Biến điệu Thanh 3: Hai thanh 3 đứng liền nhau → chữ đầu đọc thành Thanh 2 (35), chữ sau giữ Thanh 3 (214).",
  },
  {
    id: "bushi",
    zh: "不是",
    rawPy: "bù shì (4 + 4)",
    spokenPy: "bú shì (2 + 4)",
    meaningVi: "Không phải",
    rawTones: [4, 4],
    spokenTones: [2, 4],
    ruleVi: "Biến điệu 不: Trước Thanh 4, 不 đổi từ Thanh 4 (51) sang Thanh 2 (35) → bú shì.",
  },
  {
    id: "yiding",
    zh: "一定",
    rawPy: "yī dìng (1 + 4)",
    spokenPy: "yí dìng (2 + 4)",
    meaningVi: "Nhất định",
    rawTones: [1, 4],
    spokenTones: [2, 4],
    ruleVi: "Biến điệu 一: Trước Thanh 4, 一 đổi sang Thanh 2 (35) → yí dìng.",
  },
  {
    id: "yige",
    zh: "一个",
    rawPy: "yī gè (1 + 4)",
    spokenPy: "yí gè (2 + 4)",
    meaningVi: "Một cái",
    rawTones: [1, 4],
    spokenTones: [2, 4],
    ruleVi: "Biến điệu 一 trước lượng từ 个 (gốc Thanh 4): 一 đọc vút lên Thanh 2 (yí) rồi rơi gọn xuống gè.",
  },
  {
    id: "yitian",
    zh: "一天",
    rawPy: "yī tiān (1 + 1)",
    spokenPy: "yì tiān (4 + 1)",
    meaningVi: "Một ngày",
    rawTones: [1, 1],
    spokenTones: [4, 1],
    ruleVi: "Biến điệu 一 trước Thanh 1/2/3: 一 rơi xuống Thanh 4 (51) → yì tiān.",
  },
  {
    id: "zhanlanguan",
    zh: "展览馆",
    rawPy: "zhǎn lǎn guǎn (3 + 3 + 3)",
    spokenPy: "zhán lán guǎn (2 + 2 + 3)",
    meaningVi: "Nhà triển lãm",
    rawTones: [3, 3, 3],
    spokenTones: [2, 2, 3],
    ruleVi: "Biến điệu 3 Thanh 3 cấu trúc (2+1): Hai chữ đầu đọc thành Thanh 2 (35 + 35), chữ cuối giữ Thanh 3 (214).",
  },
  {
    id: "meiguanxi",
    zh: "没关系",
    rawPy: "méi guān xì (2 + 1 + 4)",
    spokenPy: "méi guān xi (2 + 1 + nhẹ)",
    meaningVi: "Không sao đâu",
    rawTones: [2, 1, 4],
    spokenTones: [2, 1, 5],
    ruleVi: "Thanh nhẹ cuối cụm: méi (vút lên 35) → guān (ngang cao 55) → xi (nhẹ, ngắn, hạ thấp tự nhiên).",
  },
];

const TARGET_CONTOURS: Record<SpokenTone, (t: number) => number> = {
  1: () => 4.8,
  2: (t) => 2.6 + 2.3 * t,
  3: (t) => (t < 0.48 ? 2.4 - (t / 0.48) * 1.3 : 1.1 + ((t - 0.48) / 0.52) * 2.7),
  4: (t) => 4.9 - 3.8 * t,
  5: (t) => 2.6 - 0.6 * t,
};

/** Tạo đường chuẩn tổng hợp [t, chao] cho cụm nhiều âm tiết để vẽ trên SVG */
export function buildPhraseReferencePath(tones: SpokenTone[]): [number, number][] {
  const k = Math.max(1, tones.length);
  const pts: [number, number][] = [];
  for (let i = 0; i < k; i++) {
    const fn = TARGET_CONTOURS[tones[i]];
    const start = i / k;
    const width = 1 / k;
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const localT = s / steps;
      const globalT = start + localT * width;
      pts.push([Number(globalT.toFixed(3)), Number(fn(localT).toFixed(2))]);
    }
  }
  return pts;
}

/** Ước lượng tần số cơ bản F0 (Hz) của 1 khung âm thanh bằng Normalized Autocorrelation (NSDF) */
export function detectPitchHz(
  buf: Float32Array,
  sampleRate: number,
  minHz = 75,
  maxHz = 450,
): number | null {
  const n = buf.length;
  if (n < 64 || sampleRate <= 0) return null;

  let energy = 0;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += buf[i];
  mean /= n;
  for (let i = 0; i < n; i++) {
    const v = buf[i] - mean;
    energy += v * v;
  }
  const rms = Math.sqrt(energy / n);
  if (rms < 0.01) return null; // khoảng lặng / nhiễu nền

  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(n - 3, Math.ceil(sampleRate / minHz));
  if (minLag >= maxLag) return null;

  const nsdf = new Float32Array(maxLag + 2);
  for (let tau = minLag - 1; tau <= maxLag + 1; tau++) {
    let acf = 0;
    let norm = 0;
    const limit = n - tau;
    for (let i = 0; i < limit; i++) {
      const a = buf[i] - mean;
      const b = buf[i + tau] - mean;
      acf += a * b;
      norm += a * a + b * b;
    }
    nsdf[tau] = norm > 1e-9 ? (2 * acf) / norm : 0;
  }

  // Tìm các đỉnh cực đại dương (tránh chọn bội số quãng tám bằng ngưỡng 0.85 * maxPeak)
  const peaks: { tau: number; val: number }[] = [];
  let maxPeak = 0;
  for (let tau = minLag; tau <= maxLag; tau++) {
    const v = nsdf[tau];
    if (v > 0.42 && v >= nsdf[tau - 1] && v > nsdf[tau + 1]) {
      peaks.push({ tau, val: v });
      if (v > maxPeak) maxPeak = v;
    }
  }
  if (!peaks.length || maxPeak < 0.45) return null;

  const chosen = peaks.find((p) => p.val >= 0.85 * maxPeak) ?? peaks[0];
  const t0 = chosen.tau;
  const y1 = nsdf[t0 - 1];
  const y2 = nsdf[t0];
  const y3 = nsdf[t0 + 1];
  const denom = 2 * y2 - y1 - y3;
  const delta = Math.abs(denom) > 1e-9 ? (y3 - y1) / (2 * denom) : 0;
  const refinedLag = t0 + Math.max(-0.5, Math.min(0.5, delta));
  const hz = sampleRate / refinedLag;
  return hz >= minHz && hz <= maxHz ? hz : null;
}

function median(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))));
  return sorted[idx];
}

/** Chuyển chuỗi khung tần số Hz sang đường cao độ chuẩn hóa thang 5 bậc Chao (1..5) */
export function hzSeriesToChao(frames: (number | null)[]): {
  points: [number, number][];
  meanHz: number;
  spanSemitones: number;
} {
  const indexed: { idx: number; hz: number }[] = [];
  frames.forEach((hz, idx) => {
    if (hz && Number.isFinite(hz)) indexed.push({ idx, hz });
  });
  if (indexed.length < 4) return { points: [], meanHz: 0, spanSemitones: 0 };

  const smoothed = indexed.map((item, i) => {
    const prev = indexed[Math.max(0, i - 1)].hz;
    const next = indexed[Math.min(indexed.length - 1, i + 1)].hz;
    return { idx: item.idx, hz: median([prev, item.hz, next]) };
  });

  const medHz = median(smoothed.map((x) => x.hz));
  const semitones = smoothed.map((x) => 12 * Math.log2(x.hz / medHz));
  const sortedSt = [...semitones].sort((a, b) => a - b);
  const p10 = percentile(sortedSt, 0.1);
  const p90 = percentile(sortedSt, 0.9);
  const span = p90 - p10;

  const firstIdx = smoothed[0].idx;
  const lastIdx = Math.max(firstIdx + 1, smoothed[smoothed.length - 1].idx);

  const points: [number, number][] = smoothed.map((x, i) => {
    const t = (x.idx - firstIdx) / (lastIdx - firstIdx);
    const st = semitones[i];
    let chao: number;
    if (span < 2.0) {
      chao = 4.7 + st * 0.35;
    } else {
      const effSpan = Math.max(5.0, span);
      chao = 1.2 + ((st - p10) / effSpan) * 3.6;
    }
    return [Number(t.toFixed(3)), Number(Math.max(1, Math.min(5, chao)).toFixed(2))];
  });

  const meanHz = Math.round(smoothed.reduce((a, b) => a + b.hz, 0) / smoothed.length);
  return { points, meanHz, spanSemitones: Number(span.toFixed(2)) };
}

/** Phân loại thanh điệu & chấm điểm độ khớp cho 1 âm tiết đơn */
export function evaluateToneContour(
  targetTone: 1 | 2 | 3 | 4,
  frames: (number | null)[],
): PitchResult {
  const { points, meanHz, spanSemitones } = hzSeriesToChao(frames);
  if (points.length < 4) {
    return {
      points: [],
      detectedTone: null,
      score: 0,
      meanHz: 0,
      feedbackVi: "Chưa thu rõ tiếng nói. Hãy đưa micro lại gần hơn và đọc to, rõ âm tiết trong khoảng 1–2 giây.",
    };
  }

  const n = points.length;
  const head = points.slice(0, Math.max(1, Math.floor(n * 0.25)));
  const mid = points.slice(Math.floor(n * 0.25), Math.max(Math.floor(n * 0.25) + 1, Math.ceil(n * 0.75)));
  const tail = points.slice(Math.floor(n * 0.75));
  const avg = (arr: [number, number][]) => arr.reduce((a, p) => a + p[1], 0) / Math.max(1, arr.length);

  const startVal = avg(head);
  const midMin = Math.min(...mid.map((p) => p[1]));
  const endVal = avg(tail);
  const delta = endVal - startVal;

  let detected: 1 | 2 | 3 | 4;
  if (spanSemitones < 2.1 && Math.abs(delta) < 0.85) {
    detected = 1;
  } else if (midMin < startVal - 0.55 && midMin < endVal - 0.45) {
    detected = 3;
  } else if (delta >= 0.95) {
    detected = 2;
  } else if (delta <= -1.05) {
    detected = 4;
  } else if (midMin <= 2.1) {
    detected = 3;
  } else {
    detected = 1;
  }

  const targetFn = TARGET_CONTOURS[targetTone];
  const mae =
    points.reduce((acc, [t, y]) => acc + Math.abs(y - targetFn(t)), 0) / points.length;
  let score = Math.round(Math.max(0, Math.min(100, 100 - mae * 24)));
  if (detected === targetTone) score = Math.max(score, 80);
  else score = Math.min(score, 68);

  let feedbackVi: string;
  if (detected === targetTone && score >= 82) {
    const praise: Record<1 | 2 | 3 | 4, string> = {
      1: "Chuẩn Thanh 1 (55)! Giọng giữ cao và phẳng rất đều, không bị tụt hơi cuối âm.",
      2: "Chuẩn Thanh 2 (35)! Đường giọng vút từ trung bình lên cao rất rõ nét.",
      3: "Chuẩn Thanh 3 (214)! Giọng hạ trầm xuống đáy rồi bật nhẹ lên rất tự nhiên.",
      4: "Chuẩn Thanh 4 (51)! Giọng rơi từ cao xuống thấp dứt khoát như người bản xứ.",
    };
    feedbackVi = praise[targetTone];
  } else {
    const tips: Record<1 | 2 | 3 | 4, string> = {
      1:
        delta < -0.7
          ? "Giọng bạn bị tụt xuống ở cuối (nghe giống Thanh 4). Với Thanh 1, hãy ngân cao và giữ phẳng đều từ đầu đến cuối."
          : "Thanh 1 cần giữ cao và phẳng đều (55) như đang ngân một nốt nhạc cố định.",
      2:
        delta <= 0.3
          ? "Đường giọng chưa đi lên đủ rõ. Với Thanh 2 (35), hãy bắt đầu ở giọng vừa rồi kéo vút lên cao như hỏi “Hả?”."
          : "Gần đúng Thanh 2 rồi! Hãy kéo phần cuối âm cao hơn một chút nữa.",
      3:
        "Với Thanh 3 (214), hãy thả lỏng hạ giọng trầm sâu xuống đáy ở giữa âm rồi nhích nhẹ lên cuối âm.",
      4:
        delta > -0.7
          ? "Giọng chưa rơi đủ mạnh. Với Thanh 4 (51), hãy bắt đầu từ điểm cao rồi buông nhanh, dứt khoát xuống thấp."
          : "Gần ra Thanh 4 rồi! Đừng kéo ngang ở đầu lâu quá, hãy hạ giọng dứt khoát hơn.",
    };
    feedbackVi = tips[targetTone];
  }

  return { points, detectedTone: detected, score, feedbackVi, meanHz };
}

/**
 * Chấm đường cao độ liên thanh / biến điệu (Sandhi) cho cụm 2–3 âm tiết.
 * Chia đều cửa sổ thời gian chuẩn hóa [0..1] theo số âm tiết mục tiêu và so khớp từng đoạn với TARGET_CONTOURS.
 */
export function evaluatePhraseContour(
  spokenTones: SpokenTone[],
  frames: (number | null)[],
): PhrasePitchResult {
  const { points, meanHz } = hzSeriesToChao(frames);
  const k = Math.max(1, spokenTones.length);

  if (points.length < k * 3) {
    return {
      points: [],
      segments: spokenTones.map((t, idx) => ({ index: idx, targetTone: t, score: 0, ok: false })),
      score: 0,
      meanHz: 0,
      feedbackVi: `Chưa thu đủ độ dài cho cụm ${k} âm tiết. Hãy đọc liền mạch, rõ ràng cả cụm trong khoảng 2–3 giây.`,
    };
  }

  const segments: PhraseSegmentScore[] = spokenTones.map((targetTone, idx) => {
    const start = idx / k;
    const end = (idx + 1) / k;
    const segPts = points.filter(([t]) => t >= start && (idx === k - 1 ? t <= end : t < end));
    if (segPts.length < 2) {
      return { index: idx, targetTone, score: 45, ok: false };
    }
    const fn = TARGET_CONTOURS[targetTone];
    const mae =
      segPts.reduce((acc, [t, y]) => {
        const localT = Math.max(0, Math.min(1, (t - start) / (end - start)));
        return acc + Math.abs(y - fn(localT));
      }, 0) / segPts.length;
    const segScore = Math.round(Math.max(20, Math.min(98, 100 - mae * 23)));
    return { index: idx, targetTone, score: segScore, ok: segScore >= 72 };
  });

  const score = Math.round(segments.reduce((a, s) => a + s.score, 0) / segments.length);
  const missed = segments.filter((s) => !s.ok);

  let feedbackVi: string;
  if (missed.length === 0 && score >= 80) {
    feedbackVi = "Tuyệt vời! Bạn chuyển thanh & nối biến điệu rất mượt, độ cao từng âm tiết đều khớp chuẩn 5 bậc.";
  } else if (missed.length > 0) {
    const labels = missed
      .map((m) => `âm tiết ${m.index + 1} (${m.targetTone === 5 ? "thanh nhẹ" : `Thanh ${m.targetTone}`})`)
      .join(", ");
    feedbackVi = `Khá ổn! Hãy chú ý chỉnh lại đường cao độ ở ${labels} — nghe lại mẫu rồi đọc liền mạch không ngắt quãng giữa các chữ nhé.`;
  } else {
    feedbackVi = "Mạch biến điệu đã đúng hướng, thử kéo rõ độ tương phản cao–thấp thêm chút nữa để đạt trên 80%!";
  }

  return { points, segments, score, feedbackVi, meanHz };
}
