import Link from "next/link";
import type { Metadata } from "next";
import grammar from "@/data/grammar.json";
import { RoadmapTabs } from "@/components/roadmap/RoadmapTabs";
import { levelLabel, LEVEL_COLORS } from "@/lib/levels";
import { GrammarDone } from "@/components/grammar/GrammarDone";

export const metadata: Metadata = {
  title: "Ngữ pháp tiếng Trung theo HSK",
  description: "50 trọng điểm ngữ pháp HSK 1–3 giải thích đối chiếu tiếng Việt, kèm ví dụ phát âm, lỗi thường gặp và bài tập tự kiểm tra.",
};

export default function GrammarListPage() {
  const levels = [...new Set(grammar.map((g) => g.level))];
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Ngữ pháp giải thích bằng tiếng Việt</div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Ngữ pháp</h1>
          <p className="text-muted mt-2 max-w-2xl">Mỗi điểm ngữ pháp gồm: trọng tâm, công thức, giải thích so sánh với tiếng Việt, ví dụ có phát âm, lỗi người Việt hay mắc và bài tự kiểm tra.</p>
        </div>
        <RoadmapTabs active="grammar" />
      </div>
      {levels.map((lv) => (
        <section key={lv} className="space-y-3">
          <h2 className="text-2xl font-extrabold flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl grid place-items-center text-white text-base" style={{ background: LEVEL_COLORS[lv] }}>{lv}</span>
            {levelLabel(lv)} · {grammar.filter((g) => g.level === lv).length} điểm ngữ pháp
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {grammar.filter((g) => g.level === lv).sort((a, b) => a.order - b.order).map((g) => (
              <Link key={g.slug} href={`/lo-trinh/ngu-phap/${g.slug}`} className="card p-4 hover:shadow-md hover:-translate-y-0.5 transition flex gap-3">
                <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary font-extrabold grid place-items-center shrink-0">{String(g.order).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="font-bold leading-snug">{g.title}</span>
                    <GrammarDone slug={g.slug} />
                  </span>
                  <span className="block han-sans text-sm text-muted">{g.titleZh}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <div className="card p-5 text-sm text-muted border-dashed">Trọn bộ 50 điểm ngữ pháp cốt lõi HSK 1–3 do NopoChin tự biên soạn riêng cho người học Việt Nam. Các cấp HSK 4–6 sẽ tiếp tục được mở rộng.</div>
    </div>
  );
}
