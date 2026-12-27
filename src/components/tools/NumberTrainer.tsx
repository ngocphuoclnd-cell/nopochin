"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, Turtle, Flame, Check, X } from "lucide-react";
import { pinyin } from "pinyin-pro";
import { speak } from "@/lib/tts";
import { useProgress } from "@/store/progress";
import { acceptedReadings, dateToChinese, phoneToChinese, priceToChinese, timeToChinese, toChinese } from "@/lib/numbers";
import { useDisplayZh } from "@/components/common/Tone";

type Mode = "so" | "gia" | "dt" | "gio" | "ngay";
type Dir = "nghe" | "doc";

interface Q { zh: string; display: string; check: (v: string) => boolean; options: { label: string; zh: string }[]; hint: string }

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

function makeQ(mode: Mode, range: number): Q {
  if (mode === "so") {
    const max = [10, 99, 999, 99999, 999999999][range];
    const n = rnd(range === 0 ? 0 : range === 1 ? 11 : 10 ** range, max);
    const near = new Set<number>([n]);
    while (near.size < 4) near.add(Math.max(0, n + rnd(-Math.max(3, Math.round(n * 0.2)), Math.max(3, Math.round(n * 0.2)))));
    return {
      zh: toChinese(n), display: n.toLocaleString("vi-VN"), hint: "VD: 42",
      check: (v) => {
        const cleaned = v.replace(/[.,\s]/g, "");
        if (/\d/.test(cleaned) && Number(cleaned) === n) return true;
        return acceptedReadings(n).includes(v.trim());
      },
      options: shuffle([...near]).map((x) => ({ label: toChinese(x), zh: toChinese(x) })),
    };
  }
  if (mode === "gia") {
    const amt = rnd(1, range >= 2 ? 999 : 99) + (Math.random() < 0.5 ? rnd(1, 9) / 10 : 0);
    const near = new Set<number>([amt]);
    while (near.size < 4) near.add(Math.max(0.1, Math.round((amt + rnd(-20, 20) / 2) * 10) / 10));
    return {
      zh: priceToChinese(amt), display: `${amt.toLocaleString("vi-VN")} tệ`, hint: "VD: 12,5 hoặc 12.5",
      check: (v) => {
        const cleaned = v.replace(",", ".").trim();
        return /\d/.test(cleaned) && Math.abs(Number(cleaned) - amt) < 0.01;
      },
      options: shuffle([...near]).map((x) => ({ label: priceToChinese(x), zh: priceToChinese(x) })),
    };
  }
  if (mode === "dt") {
    const ph = "1" + String(rnd(30, 99)) + String(rnd(10000000, 99999999));
    const fmt = `${ph.slice(0, 3)} ${ph.slice(3, 7)} ${ph.slice(7)}`;
    const variants = new Set([ph]);
    while (variants.size < 4) { const i = rnd(3, 10); variants.add(ph.slice(0, i) + rnd(0, 9) + ph.slice(i + 1)); }
    return {
      zh: phoneToChinese(ph), display: fmt, hint: "Gõ 11 chữ số",
      check: (v) => v.replace(/\D/g, "") === ph,
      options: shuffle([...variants]).map((x) => ({ label: phoneToChinese(x), zh: phoneToChinese(x) })),
    };
  }
  if (mode === "gio") {
    const h = rnd(1, 23), m = [0, 5, 10, 15, 20, 30, 40, 45, 50, 55][rnd(0, 9)];
    const opts = new Set([`${h}:${m}`]);
    while (opts.size < 4) opts.add(`${rnd(1, 23)}:${[0, 15, 30, 45][rnd(0, 3)]}`);
    const label = (s: string) => { const [a, b] = s.split(":").map(Number); return timeToChinese(a, b, true); };
    return {
      zh: timeToChinese(h, m, true), display: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`, hint: "Giờ 24h (vd 14:30)",
      check: (v) => {
        const parts = v.trim().split(/[:hg.\s]+/);
        if (!parts[0] || !/^\d+$/.test(parts[0])) return false;
        const b = parts[1] ?? "0";
        if (!/^\d+$/.test(b)) return false;
        return Number(parts[0]) % 24 === h && Number(b) === m;
      },
      options: shuffle([...opts]).map((s) => ({ label: label(s), zh: label(s) })),
    };
  }
  // ngày
  const d = new Date(rnd(2020, 2030), rnd(0, 11), rnd(1, 28));
  const opts = new Set([d.getTime()]);
  while (opts.size < 4) opts.add(new Date(d.getFullYear(), rnd(0, 11), rnd(1, 28)).getTime());
  return {
    zh: dateToChinese(d, false), display: `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`, hint: "VD: 19/12/2026",
    check: (v) => {
      const parts = v.trim().split(/[\/\-. ]+/).filter(Boolean).map(Number);
      const [a, b, c] = parts;
      if (Number.isNaN(a) || Number.isNaN(b)) return false;
      return a === d.getDate() && b === d.getMonth() + 1 && (c === undefined || (!Number.isNaN(c) && c === d.getFullYear()));
    },
    options: shuffle([...opts]).map((t) => ({ label: dateToChinese(new Date(t), false), zh: dateToChinese(new Date(t), false) })),
  };
}

const MODES: [Mode, string][] = [["so", "Số đếm"], ["gia", "Giá tiền"], ["dt", "Số điện thoại"], ["gio", "Giờ"], ["ngay", "Ngày tháng"]];

export function NumberTrainer() {
  const [mode, setMode] = useState<Mode>("so");
  const [dir, setDir] = useState<Dir>("nghe");
  const [range, setRange] = useState(1);
  const [q, setQ] = useState<Q | null>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<null | boolean>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0 });
  const [lookup, setLookup] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const dzh = useDisplayZh();
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const logAnswer = useProgress((s) => s.logAnswer);

  const pendingAudio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendingFocus = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const next = useCallback((m: Mode, r: number, d: Dir) => {
    clearTimeout(pendingAudio.current);
    clearTimeout(pendingFocus.current);
    const nq = makeQ(m, r);
    setQ(nq); setInput(""); setResult(null); setPicked(null);
    if (d === "nghe") {
      pendingAudio.current = setTimeout(() => speak(nq.zh, { rate: 0.85 }), 150);
      pendingFocus.current = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 100);
    }
  }, []);

  // khởi tạo câu đầu tiên sau khi mount (setState trong callback hẹn giờ, không đồng bộ trong effect)
  useEffect(() => {
    const t = setTimeout(() => next("so", 1, "nghe"), 0);
    return () => {
      clearTimeout(t);
      clearTimeout(pendingAudio.current);
      clearTimeout(pendingFocus.current);
    };
  }, [next]);

  const grade = (ok: boolean) => {
    setResult(ok);
    setStats((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1, streak: ok ? s.streak + 1 : 0 }));
    if (ok) addXp(1);
    logActivity("pron");
    logAnswer(ok);
    if (q) speak(q.zh, { rate: 0.85 });
  };

  const submit = () => { if (q && result === null && input.trim()) grade(q.check(input)); };
  const choose = (zh: string) => { if (!q || result !== null) return; setPicked(zh); grade(zh === q.zh); };

  return (
    <div className="space-y-4">
      <div className="card p-3 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {MODES.map(([m, l]) => (
            <button key={m} onClick={() => { setMode(m); next(m, range, dir); }} className={`pill shrink-0 !px-3 !py-1.5 ${mode === m ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>{l}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="flex gap-1 p-1 rounded-full bg-bg-soft">
            {([["nghe", "Nghe → gõ"], ["doc", "Nhìn → chọn cách đọc"]] as const).map(([d, l]) => (
              <button key={d} onClick={() => { setDir(d); next(mode, range, d); }} className={`px-3 py-1 rounded-full text-xs font-semibold ${dir === d ? "bg-ink text-bg dark:bg-primary dark:text-on-primary" : "text-muted"}`}>{l}</button>
            ))}
          </div>
          {mode === "so" && (
            <div className="flex flex-wrap gap-1 text-xs">
              {["0–10", "11–99", "100–999", "đến 10 vạn", "đến 1 tỷ"].map((l, i) => (
                <button key={l} onClick={() => { setRange(i); next(mode, i, dir); }} className={`pill ${range === i ? "bg-gold text-[#2a211c]" : "bg-bg-soft"}`}>{l}</button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2 text-sm"><b className="tabular-nums">{stats.right}/{stats.total}</b><span className="pill bg-primary-soft text-primary"><Flame size={13} />{stats.streak}</span></div>
        </div>
      </div>

      {q && (
        <div className="card p-6 md:p-10 text-center">
          {dir === "nghe" ? (
            <>
              <button onClick={() => speak(q.zh, { rate: 0.85 })} className="w-24 h-24 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg hover:scale-105 transition mx-auto" aria-label="Nghe"><Volume2 size={40} /></button>
              <button onClick={() => speak(q.zh, { rate: 0.55 })} className="mt-3 text-sm text-muted hover:text-primary inline-flex items-center gap-1"><Turtle size={15} /> Nghe chậm</button>
              <div className="flex gap-2 max-w-sm mx-auto mt-6">
                <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { if (result === null) submit(); else next(mode, range, dir); } }}
                  disabled={result !== null} placeholder={q.hint} inputMode={mode === "ngay" || mode === "gio" ? "text" : "decimal"}
                  className={`flex-1 min-w-0 rounded-2xl border-2 px-4 py-3 text-lg text-center bg-surface outline-none ${result === true ? "border-jade" : result === false ? "border-danger" : "border-border focus:border-primary"}`} />
                <button onClick={submit} disabled={result !== null} className="btn btn-primary">Kiểm tra</button>
              </div>
            </>
          ) : (
            <>
              <div className="text-5xl md:text-6xl font-extrabold tabular-nums">{q.display}</div>
              <div className="grid sm:grid-cols-2 gap-2 mt-6 max-w-xl mx-auto">
                {q.options.map((o) => {
                  const cls = result === null ? "border-border hover:border-primary" : o.zh === q.zh ? "border-jade bg-jade-soft" : o.zh === picked ? "border-danger bg-danger-soft" : "border-border opacity-50";
                  return <button key={o.zh} onClick={() => choose(o.zh)} className={`rounded-2xl border-2 px-3 py-3 han-sans text-lg transition ${cls}`}>{dzh(o.label)}</button>;
                })}
              </div>
            </>
          )}
          {result !== null && (
            <div className={`mt-6 rounded-2xl p-4 animate-pop ${result ? "bg-jade-soft" : "bg-danger-soft"}`}>
              <div className={`font-extrabold flex items-center justify-center gap-1 ${result ? "text-jade" : "text-danger"}`}>{result ? <><Check size={18} /> Chính xác!</> : <><X size={18} /> Chưa đúng</>}</div>
              <div className="text-2xl font-extrabold tabular-nums mt-1">{q.display}</div>
              <div className="han-sans text-xl mt-1">{dzh(q.zh)}</div>
              <div className="text-xs text-muted mt-0.5">{pinyin(q.zh)}</div>
              <button onClick={() => next(mode, range, dir)} className="btn btn-primary mt-3">Câu tiếp (Enter)</button>
            </div>
          )}
        </div>
      )}
      {(() => {
        const cleaned = lookup.replace(/[.,\s]/g, "");
        const parsed = /^\d{1,9}$/.test(cleaned) ? Number(cleaned) : null;
        const converted = parsed !== null ? toChinese(parsed) : "";
        return (
          <div className="card p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-muted">Tra nhanh số → tiếng Trung</div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={lookup}
                onChange={(e) => setLookup(e.target.value)}
                inputMode="numeric"
                placeholder="Nhập số bất kỳ từ 0 đến 999.999.999 (vd: 202, 10500)"
                data-testid="number-converter-input"
                className="flex-1 min-w-[200px] rounded-xl border border-border bg-bg px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
              {converted && (
                <button
                  type="button"
                  onClick={() => speak(converted, { rate: 0.85 })}
                  className="btn btn-ghost !py-2 !px-3 text-xs shrink-0"
                  aria-label="Nghe số vừa tra"
                >
                  <Volume2 size={15} /> Nghe
                </button>
              )}
            </div>
            {converted && (
              <div className="rounded-xl bg-bg-soft px-3.5 py-2.5 flex flex-wrap items-baseline justify-between gap-2" data-testid="number-converter-output">
                <span className="han-sans text-xl font-bold text-primary">{dzh(converted)}</span>
                <span className="text-xs text-muted">{pinyin(converted)}</span>
              </div>
            )}
          </div>
        );
      })()}
      <div className="card p-4 text-sm text-muted space-y-1">
        <div>
          <b className="text-ink">Ghi nhớ nhanh:</b> 0 {dzh("零")} · 2 trước lượng từ/{dzh("百")}/{dzh("千")}/{dzh("万")} đọc {dzh("两")} · 10 000 = {dzh("一万")} (vạn), 1 000 000 = {dzh("一百万")}, 100 000 000 = {dzh("一亿")}.
        </div>
        <div>
          Số điện thoại đọc từng chữ số, số 1 đọc <b>yāo ({dzh("幺")})</b> để khỏi nhầm với 7. Giá tiền nói <b>{dzh("块")}</b> (đồng) và <b>{dzh("毛")}</b> (hào): 12,5 (hoặc 12.5) tệ = {dzh("十二块五")}.
        </div>
        <div>
          Giờ: {dzh("点")} (giờ) · {dzh("半")} (rưỡi) · {dzh("一刻")} (15 phút) · {dzh("差")} (kém) · {dzh("凌晨")} (rạng sáng 0–5h) · {dzh("上午")} (sáng) · {dzh("下午")} (chiều) · {dzh("晚上")} (tối). Ngày: năm ({dzh("年")}) → tháng ({dzh("月")}) → ngày ({dzh("号")}).
        </div>
      </div>
    </div>
  );
}
