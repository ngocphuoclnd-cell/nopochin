import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import nuoStrokes from "@/assets/nuo-strokes.json";

export const alt = "NopoChin — Học tiếng Trung HSK 3.0 cho người Việt";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const fontData = await readFile(join(process.cwd(), "src/assets/BeVietnamPro-Bold.ttf"));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F7F1E5",
          color: "#2A211C",
          padding: "54px 64px",
          fontFamily: "'Be Vietnam Pro'",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: "22px",
            border: "2px solid rgba(201, 165, 74, 0.55)",
            borderRadius: "28px",
            display: "flex",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <div
            style={{
              width: "92px",
              height: "92px",
              borderRadius: "22px",
              background: "#8E1F2B",
              border: "3px solid #C9A54A",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 10px 24px rgba(142, 31, 43, 0.25)",
            }}
          >
            <svg width="60" height="60" viewBox="0 0 1024 1024">
              <g transform="translate(0, 900) scale(1, -1)">
                {nuoStrokes.map((d, idx) => (
                  <path key={idx} d={d} fill="#C9A54A" />
                ))}
              </g>
            </svg>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "44px", fontWeight: 700, color: "#8E1F2B", letterSpacing: "-0.02em" }}>NopoChin</div>
            <div style={{ fontSize: "18px", color: "#6E5D53", letterSpacing: "0.14em", textTransform: "uppercase" }}>
              Nền tảng tiếng Trung miễn phí cho người Việt
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "1020px" }}>
          <div style={{ fontSize: "64px", fontWeight: 700, lineHeight: 1.14, letterSpacing: "-0.025em", color: "#2A211C" }}>
            Lộ trình HSK 3.0 toàn diện qua cầu nối Hán Việt
          </div>
          <div style={{ fontSize: "26px", color: "#5C4D44", lineHeight: 1.4 }}>
            10.057 từ vựng HSK 1–9 · Ôn tập FSRS · Giao tiếp thực tế · Đọc hiểu · Thi thử tính giờ
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          {[
            ["#8E1F2B", "#FFF9F0", "HSK 3.0 (Cấp 1–9)"],
            ["#EFE3C8", "#2A211C", "Flashcard Hán Việt"],
            ["#DCEEE9", "#246357", "Thi thử Nghe · Đọc · Viết"],
            ["#EFE3C8", "#2A211C", "Học được Offline"],
          ].map(([bg, fg, label]) => (
            <div
              key={label}
              style={{
                background: bg,
                color: fg,
                padding: "12px 22px",
                borderRadius: "999px",
                fontSize: "20px",
                fontWeight: 700,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Be Vietnam Pro", data: fontData, style: "normal", weight: 700 }],
    },
  );
}
