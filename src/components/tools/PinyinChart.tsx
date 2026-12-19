"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Volume2, Download, CheckCircle2 } from "lucide-react";
import { loadSyllables } from "@/lib/data";
import { numToMark } from "@/lib/pinyin";
import { playPinyinSyllable, prefetchCorePinyinAudio } from "@/lib/pinyinAudio";
import { ToneContour } from "./ToneContour";

const INITIALS = ["", "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x", "zh", "ch", "sh", "r", "z", "c", "s"];
const FINAL_GROUPS: { name: string; finals: string[] }[] = [
  { name: "Vận mẫu đơn & kép", finals: ["a", "o", "e", "-i", "er", "ai", "ei", "ao", "ou", "an", "en", "ang", "eng", "ong"] },
  { name: "Nhóm i", finals: ["i", "ia", "iao", "ie", "iu", "ian", "in", "iang", "ing", "iong"] },
  { name: "Nhóm u", finals: ["u", "ua", "uo", "uai", "ui", "uan", "un", "uang", "ueng"] },
  { name: "Nhóm ü", finals: ["ü", "üe", "üan", "ün"] },
];
const ZERO: Record<string, string> = {
  i: "yi", ia: "ya", iao: "yao", ie: "ye", iu: "you", ian: "yan", in: "yin", iang: "yang", ing: "ying", iong: "yong",
  u: "wu", ua: "wa", uo: "wo", uai: "wai", ui: "wei", uan: "wan", un: "wen", uang: "wang", ueng: "weng",
  ü: "yu", üe: "yue", üan: "yuan", ün: "yun",
};

/** trả về [khóa dữ liệu (ü -> v), cách viết hiển thị] hoặc null nếu không phải âm tiết */
function spell(ini: string, fin: string): [string, string] | null {
  if (fin === "-i") return ["zh", "ch", "sh", "r", "z", "c", "s"].includes(ini) ? [ini + "i", ini + "i"] : null;
  if (!ini) {
    const s = ZERO[fin] ?? fin;
    return [s, s];
  }
  if (fin.startsWith("ü")) {
    if ("jqx".includes(ini)) { const s = ini + fin.replace("ü", "u"); return [s, s]; }
    if (ini === "n" || ini === "l") return [ini + fin.replace("ü", "v"), ini + fin];
    return null;
  }
  if (fin === "i" && ["zh", "ch", "sh", "r", "z", "c", "s"].includes(ini)) return null;
  const s = ini + fin;
  return [s, s];
}

export function PinyinChart() {
  const [syl, setSyl] = useState<Record<string, Record<string, string>> | null>(null);
  const [sel, setSel] = useState<{ key: string; label: string } | null>({ key: "ma", label: "ma" });
  const [dlState, setDlState] = useState<string>("");
  const [dlBusy, setDlBusy] = useState(false);
  useEffect(() => { loadSyllables().then(setSyl); }, []);

  const play = (key: string, tone: string) => {
    const ch = syl?.[key]?.[tone];
    playPinyinSyllable(key, tone, ch, 0.9);
  };

  const handlePrefetch = async () => {
    setDlBusy(true);
    setDlState("Đang tải gói âm chuẩn Bắc Kinh…");
    try {
      const res = await prefetchCorePinyinAudio((done, total) => {
        setDlState(`Đang lưu offline… ${Math.round((done / total) * 100)}%`);
      });
      setDlState(`✓ Đã lưu ${res.cached} âm mẫu chuẩn để nghe offline`);
    } catch {
      setDlState("Không tải đủ gói âm. Hệ thống vẫn dùng giọng máy dự phòng khi mất mạng.");
    } finally {
      setDlBusy(false);
    }
  };

  const selTones = useMemo(() => (sel && syl?.[sel.key] ? syl[sel.key] : null), [sel, syl]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className="card p-2.5 flex-1 min-w-0 w-full order-2 lg:order-1">
          <div className="overflow-auto scrollbar-thin max-h-[560px]">
            <table className="text-[11px] border-separate border-spacing-0.5 w-full">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr>
                  <th className="sticky left-0 bg-surface z-20" />
                  {INITIALS.map((i) => <th key={i || "0"} className="px-1 py-1 font-extrabold text-primary">{i || "∅"}</th>)}
                </tr>
              </thead>
              <tbody>
                {FINAL_GROUPS.map((g) => (
                  <Fragment key={g.name}>
                    <tr><td colSpan={INITIALS.length + 1} className="pt-2 pb-1 text-[10px] uppercase tracking-wider text-muted font-bold sticky left-0">{g.name}</td></tr>
                    {FINAL_GROUPS && g.finals.map((f) => (
                      <tr key={f}>
                        <th className="sticky left-0 bg-surface px-1 font-extrabold text-primary text-left">{f}</th>
                        {INITIALS.map((ini) => {
                          const sp = spell(ini, f);
                          const exists = sp && syl?.[sp[0]];
                          if (!sp || !exists) return <td key={ini} className="w-8 xl:w-9 h-7" />;
                          const active = sel?.key === sp[0];
                          return (
                            <td key={ini}>
                              <button
                                onClick={() => { setSel({ key: sp[0], label: sp[1] }); const t = Object.keys(syl?.[sp[0]] ?? {})[0]; if (t) play(sp[0], t); }}
                                className={`w-8 xl:w-9 h-7 rounded-md font-semibold transition ${active ? "bg-primary text-on-primary" : "bg-bg hover:bg-primary-soft"}`}
                              >
                                {sp[1]}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card p-4 w-full lg:w-64 lg:sticky lg:top-20 shrink-0 order-1 lg:order-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">Âm tiết đang chọn</div>
          <div className="text-4xl font-extrabold mt-1">{sel?.label}</div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {["1", "2", "3", "4"].map((t) => {
              const ch = selTones?.[t];
              return (
                <button key={t} disabled={!ch} onClick={() => sel && play(sel.key, t)} className="rounded-xl border border-border p-3 text-left hover:border-primary disabled:opacity-30 transition">
                  <div className={`text-xl font-bold t${t}`}>{sel ? numToMark(sel.key + t) : ""}</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="han-sans text-lg">{ch ?? "—"}</span>
                    <Volume2 size={14} className="text-muted" />
                  </div>
                  <ToneContour tones={[Number(t)]} width={90} height={30} />
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted mt-3">Phát bằng bản thu âm tiết chuẩn Bắc Kinh cố định trên mọi thiết bị (tự chuyển giọng máy nếu ngoại tuyến). Nhại theo 3 lần mỗi thanh.</p>
          <button onClick={handlePrefetch} disabled={dlBusy} className="btn btn-ghost !py-1.5 !px-3 text-xs w-full mt-3 justify-center">
            {dlState.startsWith("✓") ? <CheckCircle2 size={14} className="text-jade" /> : <Download size={14} />}
            {dlBusy ? dlState : "Lưu gói âm chuẩn Offline"}
          </button>
          {dlState && !dlBusy && <div className="text-[11px] text-jade mt-1.5 text-center">{dlState}</div>}
        </div>
      </div>
    </section>
  );
}
