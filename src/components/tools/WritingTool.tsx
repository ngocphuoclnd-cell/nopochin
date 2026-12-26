"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { loadChars, loadLevel } from "@/lib/data";
import type { CharInfo } from "@/lib/types";
import { StrokePractice } from "@/components/hanzi/StrokePractice";
import { parts } from "@/components/flashcard/CharBreakdown";
import { findRadicalVi } from "@/lib/radicals";
import { levelLabel } from "@/lib/levels";
import { commitTrailingPinyin } from "@/lib/ime";
import { ChineseImeInput } from "@/components/common/ChineseImeInput";
import { useDisplayZh } from "@/components/common/Tone";

export function WritingTool() {
  const dzh = useDisplayZh();
  const params = useSearchParams();
  const fromQuery = params.get("chu") ?? "";
  const wordsQuery = (params.get("tu") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const [input, setInput] = useState(fromQuery || "你好我是学生");
  const [chars, setChars] = useState(fromQuery || "你好我是学生");
  const [levelChars, setLevelChars] = useState<string[]>([]);
  const [level, setLevel] = useState(1);
  const [info, setInfo] = useState<Record<string, CharInfo>>({});
  const [size] = useState(() => (typeof window === "undefined" ? 300 : Math.max(200, Math.min(300, window.innerWidth - 96))));

  const [prevQuery, setPrevQuery] = useState(fromQuery);
  if (prevQuery !== fromQuery) {
    setPrevQuery(fromQuery);
    if (fromQuery) {
      setInput(fromQuery);
      setChars(fromQuery);
    }
  }

  useEffect(() => { loadChars().then(setInfo); }, []);
  useEffect(() => {
    loadLevel(level).then((d) => {
      const set = new Set<string>();
      d.lessons.forEach((l) => l.words.forEach((w) => [...w.hz].forEach((c) => set.add(c))));
      setLevelChars([...set]);
    });
  }, [level]);

  const displayChars = dzh(chars);
  const list = [...new Set([...displayChars].filter((c) => /\p{Script=Han}/u.test(c)))];

  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start [&>*]:min-w-0">
      <div className="card p-4 md:p-8">
        <div className="flex items-start gap-2 mb-6">
          <ChineseImeInput
            wrapperClassName="flex-1 min-w-0"
            value={input}
            onChange={setInput}
            commitFirstOnEnter
            enableChinesePunctuation={false}
            onEnterSubmit={(finalVal) => setChars(finalVal)}
            inputTestId="writing-ime-input"
            candidatesTestId="writing-ime-candidates"
            placeholder="Gõ Pinyin không dấu (vd: xuesheng) hoặc chữ Hán muốn luyện…"
            className="w-full rounded-xl border border-border bg-bg px-3 py-2 han-sans text-lg outline-none focus:border-primary"
          />
          <button
            onClick={() => {
              const committed = commitTrailingPinyin(input);
              setInput(committed);
              setChars(committed);
            }}
            className="btn btn-primary shrink-0 !px-4 !py-2.5"
          >
            Luyện
          </button>
        </div>
        {wordsQuery.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted font-semibold mr-1">Từ trong bài:</span>
            {wordsQuery.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => {
                  setInput(w);
                  setChars(w);
                }}
                className={`pill han-sans !text-sm !px-2.5 !py-1 border transition ${chars === w ? "bg-primary text-on-primary border-primary" : "bg-bg border-border hover:border-primary"}`}
              >
                {dzh(w)}
              </button>
            ))}
            {fromQuery && chars !== fromQuery && (
              <button
                type="button"
                onClick={() => {
                  setInput(fromQuery);
                  setChars(fromQuery);
                }}
                className="pill bg-bg-soft text-muted hover:text-ink !px-2.5 !py-1"
              >
                Tất cả chữ bài học
              </button>
            )}
          </div>
        )}
        {list.length ? <StrokePractice key={displayChars} chars={displayChars} inline size={size} /> : <div className="text-muted text-center py-16">Nhập ít nhất một chữ Hán.</div>}
      </div>
      <div className="space-y-4">
        <div className="card p-4">
          <div className="font-bold mb-2">Chữ trong từng cấp HSK</div>
          <div className="flex gap-1 flex-wrap mb-3">
            {[1, 2, 3, 4, 5, 6, 7].map((lv) => (
              <button key={lv} onClick={() => setLevel(lv)} className={`pill !px-2.5 !py-1 ${level === lv ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>{levelLabel(lv)}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 max-h-64 overflow-y-auto scrollbar-thin">
            {levelChars.map((c) => {
              const shown = dzh(c);
              return (
                <button key={c} onClick={() => { setInput(shown); setChars(shown); }} className="han-sans w-8 h-8 rounded-md bg-bg border border-border hover:border-primary text-base">{shown}</button>
              );
            })}
          </div>
          <div className="text-xs text-muted mt-2">{levelChars.length} chữ xuất hiện trong từ vựng cấp này</div>
        </div>
        <Link href={`/in/vo-luyen-viet/?chu=${encodeURIComponent(list.join(""))}`} target="_blank" className="btn btn-gold w-full"><Printer size={16} /> In vở luyện viết các chữ này</Link>
        {list.length > 0 && (
          <div className="card p-4 space-y-2">
            <div className="font-bold">Chiết tự ({list.length} chữ)</div>
            <div className="space-y-2 max-h-96 overflow-y-auto scrollbar-thin pr-1">
              {list.map((c) => {
                const radVi = findRadicalVi(info[c]?.rad);
                const comp = parts(info[c]?.dec);
                return (
                  <div key={c} className="flex gap-3 items-start text-sm">
                    <span className="han text-2xl text-primary w-8 shrink-0">{c}</span>
                    <div className="min-w-0">
                      <b className="uppercase">{info[c]?.hv ?? "—"}</b> <span className="text-muted">{info[c]?.nv}</span>
                      <div className="text-xs text-muted">
                        {info[c]?.rad && (
                          <>
                            Bộ <span className="han-sans text-ink">{info[c]?.rad}</span>
                            {radVi && <> ({radVi.viName} – {radVi.meaning})</>}
                          </>
                        )}
                        {comp.length > 1 && <> · Gồm <span className="han-sans text-ink">{comp.join(" + ")}</span></>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
