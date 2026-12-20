"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Loader2 } from "lucide-react";
import { isFullDictReady, searchCoreDict, searchDict, type DictHit } from "@/lib/dict";
import { levelLabel } from "@/lib/levels";
import { useDisplayZh } from "@/components/common/Tone";
import { WordDetail } from "./WordDetail";

export function DictionaryTool() {
  const params = useSearchParams();
  const urlQ = params.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  if (prevUrlQ !== urlQ) {
    setPrevUrlQ(urlQ);
    setQ(urlQ);
  }
  const dzh = useDisplayZh();
  const [loadingFull, setLoadingFull] = useState(false);
  const [pct, setPct] = useState(0);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<DictHit[]>([]);
  const [sel, setSel] = useState<DictHit | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reqId = useRef(0);

  useEffect(() => {
    clearTimeout(timer.current);
    const query = q.trim();
    if (!query) {
      timer.current = setTimeout(() => {
        setResults([]);
        setSel(null);
        setSearched(false);
      }, 0);
      return () => clearTimeout(timer.current);
    }
    const id = ++reqId.current;
    timer.current = setTimeout(async () => {
      // 1. Trả kết quả tức thì từ 30.000 từ thông dụng (dict-core)
      if (!isFullDictReady()) {
        try {
          const quick = await searchCoreDict(query);
          if (id === reqId.current && quick.length > 0) {
            setResults(quick);
            setSel((prev) => (prev && quick.some((x) => x.simp === prev.simp && x.pn === prev.pn) ? prev : quick[0]));
          }
        } catch {
          // bỏ qua nếu chưa có dict-core
        }
        if (id === reqId.current) setLoadingFull(true);
      }
      // 2. Chỉ dựng chỉ mục từ điển đầy đủ 122k mục ở lần tra đầu tiên
      const full = await searchDict(query, 60, (p) => { if (id === reqId.current) setPct(p); });
      if (id !== reqId.current) return;
      setResults(full);
      setSel((prev) => (prev && full.some((x) => x.simp === prev.simp && x.pn === prev.pn) ? prev : full[0] ?? null));
      setLoadingFull(false);
      setSearched(true);
    }, 150);
    return () => clearTimeout(timer.current);
  }, [q]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={20} />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tra từ: 学习 · xuexi / xuéxí / xue2xi2 · học tập · nhĩ hảo"
          className="w-full rounded-2xl border-2 border-border bg-surface pl-12 pr-12 py-4 text-lg outline-none focus:border-primary han-sans"
        />
        {loadingFull && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-muted" size={20} />}
      </div>
      {loadingFull && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted">
            <span>Đang tải từ điển đầy đủ 122.000+ mục (chỉ tải lần đầu)…</span>
            <span className="font-bold tabular-nums">{pct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-bg-soft overflow-hidden">
            <div className="h-full bg-primary transition-all duration-150" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
      {!q.trim() && !loadingFull && (
        <div className="text-sm text-muted">Nhập chữ Hán, pinyin hoặc nghĩa tiếng Việt để bắt đầu tra cứu (từ thông dụng hiện tức thì, từ điển đầy đủ chỉ tải khi bạn tra).</div>
      )}
      {searched && !loadingFull && q.trim() && !results.length && <div className="card p-6 text-muted">Không tìm thấy “{q}”.</div>}
      {results.length > 0 && (
        <div className="grid md:grid-cols-[1fr_1.2fr] gap-4 items-start">
          <div className="card divide-y divide-border overflow-hidden">
            {results.map((r, i) => (
              <button key={r.simp + r.pn + i} onClick={() => setSel(r)} className={`w-full text-left px-4 py-3 flex items-center gap-3 transition ${sel === r ? "bg-primary-soft/60" : "hover:bg-bg-soft"}`}>
                <span className="han-sans text-2xl shrink-0">{dzh(r.simp) === r.simp ? r.simp : (r.trad || dzh(r.simp))}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{r.py}</span>
                    {r.hv && <span className="text-[11px] uppercase text-muted font-medium">· {r.hv}</span>}
                  </span>
                  <span className="block text-xs text-muted truncate">{r.vi.join("; ")}</span>
                </span>
                {r.lv && <span className="pill bg-gold-soft shrink-0 !text-[10px]">{levelLabel(r.lv)}</span>}
              </button>
            ))}
          </div>
          {sel && (
            <div className="card p-5 md:sticky md:top-20">
              <WordDetail key={sel.simp + sel.pn} hit={sel} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
