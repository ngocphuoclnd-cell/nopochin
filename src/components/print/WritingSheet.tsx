"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { loadChars } from "@/lib/data";
import { useDisplayZh } from "@/components/common/Tone";
import type { CharInfo } from "@/lib/types";

const NEUTRAL_WORD_PY: Record<string, string> = {
  谢谢: "xiè xie",
  不客气: "bú kè qi",
  对不起: "duì bu qǐ",
  没关系: "méi guān xi",
  爸爸: "bà ba",
  妈妈: "mā ma",
  哥哥: "gē ge",
  姐姐: "jiě jie",
  弟弟: "dì di",
  妹妹: "mèi mei",
  东西: "dōng xi",
  先生: "xiān sheng",
  名字: "míng zi",
  妻子: "qī zi",
  告诉: "gào su",
  意思: "yì si",
};
const CELLS = 10;      // ô mỗi hàng
const TRACE = 3;       // số ô chữ mờ để tô

/** Ô 米字格 */
function Grid({ children, size }: { children?: React.ReactNode; size: number }) {
  return (
    <div className="relative border border-[#c9a54a]" style={{ width: size, height: size }}>
      <svg className="absolute inset-0" width={size} height={size} aria-hidden>
        <g stroke="#e2c98a" strokeWidth="0.7" strokeDasharray="3 3">
          <line x1="0" y1="0" x2={size} y2={size} /><line x1={size} y1="0" x2="0" y2={size} />
          <line x1={size / 2} y1="0" x2={size / 2} y2={size} /><line x1="0" y1={size / 2} x2={size} y2={size / 2} />
        </g>
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

interface StrokeData { strokes: string[] }

/** Thứ tự nét: hiển thị từng bước (dữ liệu hanzi-writer-data) */
function StrokeSteps({ ch }: { ch: string }) {
  const [data, setData] = useState<StrokeData | null>(null);
  useEffect(() => {
    fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/${encodeURIComponent(ch)}.json`).then((r) => (r.ok ? r.json() : null)).then(setData).catch(() => {});
  }, [ch]);
  if (!data) return null;
  const steps = data.strokes.slice(0, 20);
  return (
    <div className="flex flex-wrap gap-0.5">
      {steps.map((_, i) => (
        <svg key={i} width="22" height="22" viewBox="0 0 1024 1024" className="border border-[#eee]">
          <g transform="translate(0, 900) scale(1, -1)">
            {data.strokes.slice(0, i + 1).map((d, j) => <path key={j} d={d} fill={j === i ? "#8e1f2b" : "#555"} />)}
          </g>
        </svg>
      ))}
    </div>
  );
}

export function WritingSheet() {
  const params = useSearchParams();
  const dzh = useDisplayZh();
  const raw = params.get("chu") ?? "你好我是学生";
  const wordsParam = (params.get("tu") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const title = params.get("ten") ?? "Vở luyện viết";
  const chars = [...new Set([...raw].filter((c) => /\p{Script=Han}/u.test(c)))].slice(0, 40);
  const [info, setInfo] = useState<Record<string, CharInfo>>({});
  const [py, setPy] = useState<Record<string, string>>({});
  const [wordPys, setWordPys] = useState<Record<string, string>>({});

  useEffect(() => {
    loadChars().then(setInfo).catch(() => {});
    import("pinyin-pro").then(({ pinyin }) => {
      const charPyMap: Record<string, string> = {};
      const wPyMap: Record<string, string> = {};
      // Tính Pinyin theo từng từ ghép trước để chữ đa âm (了 le, 睡觉 jiào, 音乐 yuè, 银行 háng) đúng ngữ cảnh bài học
      for (const word of wordsParam) {
        const wChars = [...word].filter((c) => /\p{Script=Han}/u.test(c));
        if (!wChars.length) continue;
        const cleanWord = wChars.join("");
        const arr = NEUTRAL_WORD_PY[cleanWord]
          ? NEUTRAL_WORD_PY[cleanWord].split(" ")
          : wChars.length === 1 && wChars[0] === "了"
            ? ["le"]
            : pinyin(cleanWord, { type: "array" });
        wPyMap[word] = arr.join(" ");
        wChars.forEach((ch, idx) => {
          if (!charPyMap[ch] && arr[idx]) charPyMap[ch] = arr[idx];
        });
      }
      for (const c of chars) {
        if (!charPyMap[c]) charPyMap[c] = c === "了" ? "le" : pinyin(c);
      }
      setPy(charPyMap);
      setWordPys(wPyMap);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, params.get("tu")]);

  return (
    <div className="mx-auto max-w-[210mm] px-4 py-6 print:p-0 bg-white text-[#2a211c]">
      <div className="no-print flex items-center justify-between gap-3 mb-4">
        <div className="text-sm text-[#5c4f45]">Mẹo: chọn khổ A4, lề mặc định. Có thể lưu thành PDF.</div>
        <button onClick={() => window.print()} className="btn btn-primary shrink-0 whitespace-nowrap"><Printer size={16} /> In / Lưu PDF</button>
      </div>
      <div className="flex items-end justify-between border-b-2 border-[#8e1f2b] pb-2 mb-3">
        <div>
          <h1 className="text-xl font-extrabold">{title}</h1>
          <div className="text-xs">Họ tên: ........................................ Ngày: ....../....../..........</div>
        </div>
        <div className="text-right text-xs"><b className="text-[#8e1f2b]">NopoChin</b><br />nopochin · luyện viết chữ Hán</div>
      </div>
      {wordsParam.length > 0 && (
        <div className="mb-3 pb-2 border-b border-[#e6dccb] flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <b className="text-[#8e1f2b]">Từ vựng trong bài:</b>
          {wordsParam.map((w) => (
            <span key={w} className="han-sans">
              <b>{dzh(w)}</b> {wordPys[w] ? <span className="text-[#5c4f45]">({wordPys[w]})</span> : null}
            </span>
          ))}
        </div>
      )}
      <div className="space-y-3 overflow-x-auto print:overflow-visible">
        {chars.map((c) => {
          const disp = dzh(c);
          return (
            <div key={c} className="break-inside-avoid">
              <div className="flex items-center gap-3 text-xs mb-1 min-w-[680px] print:min-w-0">
                <b className="text-sm">{py[c] ?? ""}</b>
                {(info[disp]?.hv || info[c]?.hv) && <span className="uppercase">{info[disp]?.hv || info[c]?.hv}</span>}
                {(info[disp]?.nv || info[c]?.nv) && <span className="text-[#7a6a5e] truncate">{info[disp]?.nv || info[c]?.nv}</span>}
                <span className="ml-auto"><StrokeSteps ch={disp} /></span>
              </div>
              <div className="flex">
                {Array.from({ length: CELLS }).map((_, i) => (
                  <Grid key={i} size={68}>
                    {i === 0 && <span className="han text-[52px] leading-none">{disp}</span>}
                    {i > 0 && i <= TRACE && <span className="han text-[52px] leading-none text-[#d9d2c5]">{disp}</span>}
                  </Grid>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
