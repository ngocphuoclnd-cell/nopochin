"use client";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Volume2, Download, CheckCircle2 } from "lucide-react";
import { useProgress } from "@/store/progress";
import { todayKey } from "@/lib/date";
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
  if ("jqx".includes(ini) && fin.startsWith("u")) return null;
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
  const heard = useProgress(s => s.sounds?.date === todayKey() ? s.sounds.keys.length : 0);
  const [dlState, setDlState] = useState<string>("");
  const [dlBusy, setDlBusy] = useState(false);
  useEffect(() => { loadSyllables().then(setSyl); }, []);

  const play = (key: string, tone: string) => {
    const ch = syl?.[key]?.[tone];
    void playPinyinSyllable(key, tone, ch, 0.9, () => useProgress.getState().hearSyllable(key));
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
      {/* Thanh nghe 4 thanh của âm tiết đang chọn — đặt ngay phía trên bảng để nhìn thấy tức thì và nhường trọn chiều ngang 1280px cho bảng 22 thanh mẫu */}
      <div className="card p-4 md:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Âm tiết đang chọn:</span>
            <span className="text-3xl font-extrabold text-primary">{sel?.label}</span>
            <span className="text-xs text-muted hidden sm:inline">— Bấm từng thanh để nghe giọng chuẩn Bắc Kinh & nhại lại 3 lần</span>
          </div>
          <button onClick={handlePrefetch} disabled={dlBusy} className="btn btn-ghost !py-1.5 !px-3 text-xs">
            {dlState.startsWith("✓") ? <CheckCircle2 size={14} className="text-jade" /> : <Download size={14} />}
            {dlBusy ? dlState : "Lưu gói âm chuẩn Offline"}
          </button>
        </div>
        <p className="text-sm text-muted">Sau j, q, x, âm ü bỏ hai chấm khi viết. Tìm ju, qu, xu ở nhóm ü. Phân biệt lu/lü và nu/nü.</p>
        <p className="text-sm font-semibold text-jade" data-testid="heard-count">Hôm nay đã nghe {heard}/5 âm tiết khác nhau</p>
        {dlState && !dlBusy && <div className="text-[11px] text-jade">{dlState}</div>}
        <div className={`grid grid-cols-2 ${selTones?.["5"] ? "sm:grid-cols-5" : "sm:grid-cols-4"} gap-2.5`}>
          {(selTones?.["5"] ? ["1", "2", "3", "4", "5"] : ["1", "2", "3", "4"]).map((t) => {
            const ch = selTones?.[t];
            return (
              <button
                key={t}
                disabled={!ch}
                onClick={() => sel && play(sel.key, t)}
                className="rounded-2xl border border-border bg-bg p-3 text-left hover:border-primary disabled:opacity-30 transition flex items-center justify-between gap-2"
              >
                <div>
                  <div className={`text-2xl font-extrabold t${t}`}>{sel ? (t === "5" ? `${sel.label} ·` : numToMark(sel.key + t)) : ""}</div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-muted">
                    <span className="han-sans text-lg text-ink">{ch ?? "—"}</span>
                    <Volume2 size={14} className="text-primary" />
                  </div>
                </div>
                <ToneContour tones={[Number(t)]} width={64} height={30} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Bảng tổ hợp 22 thanh mẫu × 37 vận mẫu */}
      <div className="card p-3 w-full">
        <div className="overflow-auto scrollbar-thin max-h-[560px]">
          <table className="text-xs border-separate border-spacing-0.5 w-full">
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
                  {g.finals.map((f) => (
                    <tr key={f} data-final={f}>
                      <th className="sticky left-0 bg-surface px-1.5 font-extrabold text-primary text-left">{f}</th>
                      {INITIALS.map((ini) => {
                        const sp = spell(ini, f);
                        const exists = sp && syl?.[sp[0]];
                        if (!sp || !exists) return <td key={ini} className="w-9 xl:w-11 h-7" />;
                        const active = sel?.key === sp[0];
                        return (
                          <td key={ini}>
                            <button
                              onClick={() => { setSel({ key: sp[0], label: sp[1] }); const t = Object.keys(syl?.[sp[0]] ?? {})[0]; if (t) play(sp[0], t); }}
                              className={`w-full min-w-[2.15rem] h-7 px-0.5 rounded-md font-semibold transition ${active ? "bg-primary text-on-primary" : "bg-bg hover:bg-primary-soft"}`}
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
    </section>
  );
}
