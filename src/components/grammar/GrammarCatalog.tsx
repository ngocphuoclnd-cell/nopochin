"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { levelLabel, LEVEL_COLORS } from "@/lib/levels";
import { GrammarDone } from "./GrammarDone";
import { useProgress } from "@/store/progress";
import { useMounted } from "@/lib/useMounted";
import { useDisplayZh } from "@/components/common/Tone";
import { toTraditional } from "@/lib/trad";

export interface GrammarSummaryItem {
  slug: string;
  level: number;
  order: number;
  title: string;
  titleZh: string;
  summary?: string;
  structures?: string[];
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

export function GrammarCatalog({ items }: { items: GrammarSummaryItem[] }) {
  const [query, setQuery] = useState("");
  const [lvFilter, setLvFilter] = useState<number | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "todo" | "done">("all");
  const mounted = useMounted();
  const dzh = useDisplayZh();
  const lessons = useProgress((s) => s.lessons);

  const levels = useMemo(() => [...new Set(items.map((g) => g.level))].sort((a, b) => a - b), [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qFold = fold(q);
    return items.filter((g) => {
      if (lvFilter !== "all" && g.level !== lvFilter) return false;
      if (mounted && statusFilter !== "all") {
        const isDone = !!lessons[`g:${g.slug}`]?.passed;
        if (statusFilter === "done" && !isDone) return false;
        if (statusFilter === "todo" && isDone) return false;
      }
      if (!q) return true;
      const hay = `${g.title} ${g.titleZh} ${toTraditional(g.titleZh)} ${g.summary ?? ""} ${(g.structures ?? []).join(" ")} ${toTraditional((g.structures ?? []).join(" "))}`.toLowerCase();
      return hay.includes(q) || fold(hay).includes(qFold);
    });
  }, [items, query, lvFilter, statusFilter, mounted, lessons]);

  const visibleLevels = lvFilter === "all" ? levels : levels.filter((lv) => lv === lvFilter);

  return (
    <div className="space-y-6">
      <div className="card p-4 space-y-3" data-testid="grammar-filters">
        <div className="relative">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm điểm ngữ pháp (vd: 把, so sánh 比, bị động 被, rồi 了, bổ ngữ…)"
            aria-label="Tìm kiếm điểm ngữ pháp"
            className="w-full rounded-xl border border-border bg-bg pl-10 pr-9 py-2.5 text-sm outline-none focus:border-primary han-sans"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-bg-soft grid place-items-center text-muted"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo cấp độ HSK">
            <button
              type="button"
              onClick={() => setLvFilter("all")}
              className={`pill !px-3 !py-1.5 transition ${lvFilter === "all" ? "bg-primary text-on-primary" : "bg-bg-soft text-muted hover:text-ink"}`}
            >
              Tất cả ({items.length})
            </button>
            {levels.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLvFilter(lv)}
                className={`pill !px-3 !py-1.5 transition ${lvFilter === lv ? "bg-primary text-on-primary" : "bg-bg-soft text-muted hover:text-ink"}`}
              >
                {levelLabel(lv)} ({items.filter((g) => g.level === lv).length})
              </button>
            ))}
          </div>
          <div className="flex gap-1 p-1 rounded-full bg-bg-soft text-xs">
            {([
              ["all", "Tất cả"],
              ["todo", "Chưa học"],
              ["done", "Đã học"],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`rounded-full px-2.5 py-1 font-semibold transition ${statusFilter === k ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-8 text-center text-muted space-y-2">
          <div className="font-bold text-ink">Không tìm thấy chuyên đề ngữ pháp phù hợp</div>
          <div className="text-sm">Thử đổi từ khóa hoặc chọn lại bộ lọc cấp độ HSK ở phía trên.</div>
        </div>
      ) : (
        visibleLevels.map((lv) => {
          const lvItems = filtered.filter((g) => g.level === lv).sort((a, b) => a.order - b.order);
          if (!lvItems.length) return null;
          return (
            <section key={lv} className="space-y-3">
              <h2 className="text-2xl font-extrabold flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl grid place-items-center text-white text-base" style={{ background: LEVEL_COLORS[lv] }}>{lv}</span>
                {levelLabel(lv)} · {lvItems.length} điểm ngữ pháp
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {lvItems.map((g) => (
                  <Link key={g.slug} href={`/lo-trinh/ngu-phap/${g.slug}`} className="card p-4 hover:shadow-md hover:-translate-y-0.5 transition flex gap-3">
                    <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary font-extrabold grid place-items-center shrink-0">{String(g.order).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-bold leading-snug">{mounted ? dzh(g.title) : g.title}</span>
                        <GrammarDone slug={g.slug} />
                      </span>
                      <span className="block han-sans text-sm text-muted">{mounted ? dzh(g.titleZh) : g.titleZh}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
