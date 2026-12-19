"use client";
import { useState } from "react";
import { Volume2 } from "lucide-react";
import { playPinyinSyllable } from "@/lib/pinyinAudio";

export type MouthMode = "zcs" | "zhchsh" | "jqx" | "aspirated" | "round_u";

interface SampleSound {
  py: string;
  key: string;
  tone: 1 | 2 | 3 | 4;
  hz: string;
  vi: string;
}

interface DiagramSpec {
  id: MouthMode;
  badge: string;
  title: string;
  tongueTip: string;
  lips: string;
  vnCompare: string;
  tonguePath: string;
  contactPoint?: [number, number];
  airStrong?: boolean;
  roundLips?: boolean;
  samples: SampleSound[];
}

export const MOUTH_SPECS: Record<MouthMode, DiagramSpec> = {
  zcs: {
    id: "zcs",
    badge: "z · c · s",
    title: "Âm đầu lưỡi thẳng (z, c, s)",
    tongueTip: "Đầu lưỡi duỗi thẳng, chạm nhẹ mặt sau răng cửa trên/dưới tạo khe hẹp.",
    lips: "Môi mở tự nhiên, hơi dẹt ngang, tuyệt đối không chu môi.",
    vnCompare: "z ≈ “dz/ch” nhẹ không bật hơi · c = z + bật hơi mạnh · s ≈ “x” tiếng Việt (như “xa”).",
    tonguePath: "M 48 148 Q 92 122 135 118 Q 168 115 186 105 Q 176 135 138 146 Z",
    contactPoint: [186, 104],
    samples: [
      { py: "zī", key: "zi", tone: 1, hz: "资", vi: "lưỡi thẳng, không bật" },
      { py: "cī", key: "ci", tone: 1, hz: "疵", vi: "lưỡi thẳng + bật hơi" },
      { py: "sī", key: "si", tone: 1, hz: "思", vi: "xát nhẹ đầu lưỡi" },
      { py: "zǎo", key: "zao", tone: 3, hz: "早", vi: "chào buổi sáng" },
    ],
  },
  zhchsh: {
    id: "zhchsh",
    badge: "zh · ch · sh · r",
    title: "Âm đầu lưỡi cong / quặt lưỡi (zh, ch, sh, r)",
    tongueTip: "Đầu lưỡi cong ngược lên chạm (hoặc sát) ngạc cứng ngay phía sau lợi răng trên.",
    lips: "Môi hơi mở tròn tự nhiên để tạo khoang cộng hưởng trầm.",
    vnCompare: "zh ≈ “tr” miền Trung/Nam (không bật hơi) · ch = zh + bật hơi mạnh · sh ≈ “s” nặng · r ≈ “r” mềm không rung.",
    tonguePath: "M 48 148 Q 95 126 134 112 Q 154 96 154 76 Q 166 98 152 136 Z",
    contactPoint: [154, 75],
    samples: [
      { py: "zhī", key: "zhi", tone: 1, hz: "知", vi: "cong lưỡi, không bật" },
      { py: "chī", key: "chi", tone: 1, hz: "吃", vi: "cong lưỡi + bật hơi" },
      { py: "shī", key: "shi", tone: 1, hz: "师", vi: "thầy cô (老师)" },
      { py: "rì", key: "ri", tone: 4, hz: "日", vi: "ngày, mặt trời" },
    ],
  },
  jqx: {
    id: "jqx",
    badge: "j · q · x",
    title: "Âm mặt lưỡi (j, q, x)",
    tongueTip: "Đầu lưỡi CẮM XUỐNG mặt sau răng cửa dưới; phần mặt lưỡi nâng cao áp sát vòm miệng cứng.",
    lips: "Khóe môi kéo dẹt sang hai bên như đang mỉm cười (trừ khi ghép với ü như ju, qu, xu).",
    vnCompare: "j ≈ “ch” Việt nhẹ · q = j + bật hơi thật mạnh · x ≈ “x” Việt nhưng mặt lưỡi nâng cao hơn, âm trong và sắc.",
    tonguePath: "M 48 148 Q 100 84 146 82 Q 174 84 185 124 Q 164 142 128 148 Z",
    contactPoint: [138, 79],
    samples: [
      { py: "jī", key: "ji", tone: 1, hz: "机", vi: "mặt lưỡi, không bật" },
      { py: "qī", key: "qi", tone: 1, hz: "七", vi: "số 7 (bật hơi mạnh)" },
      { py: "xī", key: "xi", tone: 1, hz: "西", vi: "phía tây" },
      { py: "xiè", key: "xie", tone: 4, hz: "谢", vi: "cảm ơn (谢谢)" },
    ],
  },
  aspirated: {
    id: "aspirated",
    badge: "b/p · d/t · g/k",
    title: "Phân biệt Không bật hơi & Bật hơi mạnh",
    tongueTip: "Vị trí môi/lưỡi của cặp b–p, d–t, g–k giống hệt nhau; khác biệt nằm ở luồng hơi bắn ra từ phổi.",
    lips: "Đặt tờ giấy mỏng cách miệng 5 cm: đọc b, d, g giấy đứng yên; đọc p, t, k giấy bay mạnh!",
    vnCompare: "Đừng đọc b thành “bờ” hay d thành “đờ”! b ≈ “p” Việt · p = “p” bật hơi · d ≈ “t” Việt · t ≈ “th” bật hơi.",
    tonguePath: "M 48 148 Q 96 118 142 112 Q 168 108 176 92 Q 170 132 134 146 Z",
    contactPoint: [175, 91],
    airStrong: true,
    samples: [
      { py: "bā", key: "ba", tone: 1, hz: "八", vi: "không bật hơi" },
      { py: "pā", key: "pa", tone: 1, hz: "趴", vi: "bật hơi mạnh" },
      { py: "dā", key: "da", tone: 1, hz: "搭", vi: "≈ “ta” không bật" },
      { py: "tā", key: "ta", tone: 1, hz: "他", vi: "≈ “tha” bật hơi" },
    ],
  },
  round_u: {
    id: "round_u",
    badge: "ü (yu · ju · qu · xu)",
    title: "Nguyên âm tròn môi ü",
    tongueTip: "Lưỡi giữ NGUYÊN ở vị trí đọc âm “i” (mặt lưỡi nâng cao phía trước, đầu lưỡi chạm răng dưới).",
    lips: "Hai môi chúm tròn nhỏ như đang huýt sáo và giữ nguyên từ đầu đến cuối âm (không bè ra như “uy” tiếng Việt).",
    vnCompare: "Mẹo 2 giây: Ngân dài âm “iiii…” rồi giữ nguyên lưỡi, từ từ chúm tròn hai môi lại → sẽ tự phát ra đúng âm “ü”!",
    tonguePath: "M 48 148 Q 102 86 146 84 Q 174 88 184 124 Q 164 142 128 148 Z",
    contactPoint: [204, 108],
    roundLips: true,
    samples: [
      { py: "nǚ", key: "nv", tone: 3, hz: "女", vi: "nữ (gõ phím: nv)" },
      { py: "lǜ", key: "lv", tone: 4, hz: "绿", vi: "xanh lá (gõ: lv)" },
      { py: "qù", key: "qu", tone: 4, hz: "去", vi: "đi (q + ü viết qu)" },
      { py: "xué", key: "xue", tone: 2, hz: "学", vi: "học (x + üe viết xue)" },
    ],
  },
};

const ORDER: MouthMode[] = ["zhchsh", "zcs", "jqx", "aspirated", "round_u"];

export function MouthDiagram({
  initial = "zhchsh",
  lockedMode,
}: {
  initial?: MouthMode;
  lockedMode?: MouthMode;
}) {
  const [mode, setMode] = useState<MouthMode>(lockedMode ?? initial);
  const active = MOUTH_SPECS[lockedMode ?? mode];

  return (
    <div className="card p-4 md:p-6 space-y-4" data-testid="mouth-diagram">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Sơ đồ mặt cắt khẩu hình & vị trí lưỡi</div>
          <h3 className="text-lg md:text-xl font-extrabold mt-0.5">{active.title}</h3>
        </div>
        {!lockedMode && (
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Chọn nhóm âm">
            {ORDER.map((k) => {
              const s = MOUTH_SPECS[k];
              const on = k === mode;
              return (
                <button
                  key={k}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setMode(k)}
                  className={`pill !px-3 !py-1.5 text-xs font-bold transition ${on ? "bg-primary text-on-primary" : "bg-bg-soft text-ink hover:bg-primary-soft"}`}
                >
                  {s.badge}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-[260px_1fr] gap-5 items-center">
        <div className="rounded-2xl bg-bg border border-border p-3 flex items-center justify-center">
          <svg
            viewBox="0 0 240 180"
            className="w-full max-w-[240px] h-auto"
            role="img"
            aria-label={`Sơ đồ vị trí lưỡi cho nhóm âm ${active.badge}`}
          >
            {/* Vòm miệng cứng & ngạc mềm */}
            <path
              d="M 42 110 Q 52 54 118 54 Q 162 54 182 78 L 194 84"
              fill="none"
              stroke="var(--ink)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <text x="94" y="45" fontSize="9" fill="var(--muted)" fontWeight="700">Vòm ngạc cứng</text>

            {/* Răng cửa trên & dưới */}
            <rect x="184" y="80" width="9" height="18" rx="3" fill="#f5efe6" stroke="var(--ink)" strokeWidth="2" />
            <rect x="184" y="114" width="9" height="17" rx="3" fill="#f5efe6" stroke="var(--ink)" strokeWidth="2" />

            {/* Môi trên & môi dưới */}
            {active.roundLips ? (
              <>
                <ellipse cx="203" cy="96" rx="8" ry="6" fill="var(--primary-fg)" opacity="0.88" />
                <ellipse cx="203" cy="112" rx="8" ry="6" fill="var(--primary-fg)" opacity="0.88" />
              </>
            ) : (
              <>
                <path d="M 193 80 Q 206 82 204 94" fill="none" stroke="var(--primary-fg)" strokeWidth="5" strokeLinecap="round" />
                <path d="M 193 130 Q 206 128 204 116" fill="none" stroke="var(--primary-fg)" strokeWidth="5" strokeLinecap="round" />
              </>
            )}

            {/* Cằm & hàm dưới */}
            <path d="M 42 152 L 178 152 Q 196 150 200 132" fill="none" stroke="var(--border)" strokeWidth="3" />

            {/* Khối lưỡi */}
            <path
              d={active.tonguePath}
              fill="var(--primary-fg)"
              fillOpacity="0.24"
              stroke="var(--primary-fg)"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <text x="78" y="136" fontSize="10" fill="var(--primary-fg)" fontWeight="800">Lưỡi</text>

            {/* Điểm chạm / tạo khe âm */}
            {active.contactPoint && (
              <g>
                <circle cx={active.contactPoint[0]} cy={active.contactPoint[1]} r="9" fill="var(--gold)" fillOpacity="0.35" />
                <circle cx={active.contactPoint[0]} cy={active.contactPoint[1]} r="4.5" fill="var(--gold)" stroke="var(--ink)" strokeWidth="1.5" />
              </g>
            )}

            {/* Luồng hơi bật ra */}
            <path
              d={active.airStrong ? "M 208 104 L 235 96 M 208 105 L 236 105 M 208 106 L 235 114" : "M 208 105 Q 220 105 228 105"}
              fill="none"
              stroke="var(--jade)"
              strokeWidth={active.airStrong ? "2.8" : "2"}
              strokeDasharray={active.airStrong ? undefined : "3 3"}
              strokeLinecap="round"
            />
            <text x="196" y="168" fontSize="8.5" fill="var(--jade)" fontWeight="700">
              {active.airStrong ? "Hơi bật mạnh!" : "Luồng hơi"}
            </text>
          </svg>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="rounded-xl bg-bg p-3 border border-border">
            <span className="text-xs font-bold uppercase tracking-wider text-primary block">1. Vị trí đặt lưỡi</span>
            <p className="mt-0.5">{active.tongueTip}</p>
          </div>
          <div className="rounded-xl bg-bg p-3 border border-border">
            <span className="text-xs font-bold uppercase tracking-wider text-gold block">2. Khẩu hình môi & luồng hơi</span>
            <p className="mt-0.5">{active.lips}</p>
          </div>
          <div className="rounded-xl bg-jade-soft/60 p-3 border border-jade/30">
            <span className="text-xs font-bold uppercase tracking-wider text-jade block">3. Đối chiếu tiếng Việt (tránh đọc sai)</span>
            <p className="mt-0.5">{active.vnCompare}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-xs font-bold text-muted mr-1">Nghe thử ngay:</span>
            {active.samples.map((s) => (
              <button
                key={s.py + s.hz}
                type="button"
                onClick={() => playPinyinSyllable(s.key, s.tone, s.hz, 0.88)}
                className="rounded-xl border border-border bg-surface hover:border-primary px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 transition"
                title={s.vi}
              >
                <Volume2 size={13} className="text-primary shrink-0" />
                <b className="text-ink">{s.py}</b>
                <span className="han text-sm text-muted">{s.hz}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
