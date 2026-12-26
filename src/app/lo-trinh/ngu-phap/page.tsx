import type { Metadata } from "next";
import grammarIndex from "@/data/grammar-index.json";
import { RoadmapTabs } from "@/components/roadmap/RoadmapTabs";
import { GrammarCatalog } from "@/components/grammar/GrammarCatalog";

export const metadata: Metadata = {
  title: "Ngữ pháp tiếng Trung trọn bộ HSK 1–9 (110 chuyên đề)",
  description: "110 trọng điểm ngữ pháp HSK 1–9 (gồm 15 chuyên đề văn viết học thuật C1–C2) giải thích đối chiếu tiếng Việt, kèm ví dụ phát âm, lỗi thường gặp và bài tập tự kiểm tra.",
};

export default function GrammarListPage() {
  const catalogItems = grammarIndex.map(({ slug, level, order, title, titleZh, structures }) => ({
    slug,
    level,
    order,
    title,
    titleZh,
    structures,
  }));
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Ngữ pháp giải thích bằng tiếng Việt · HSK 1–9</div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Ngữ pháp</h1>
          <p className="text-muted mt-2 max-w-2xl">Mỗi điểm ngữ pháp gồm: trọng tâm, công thức, giải thích so sánh với tiếng Việt, ví dụ có phát âm, lỗi người Việt hay mắc, bài tự kiểm tra và đặt câu trực tiếp với AI.</p>
        </div>
        <RoadmapTabs active="grammar" />
      </div>
      <GrammarCatalog items={catalogItems} />
      <div className="card p-5 text-sm text-muted border-dashed">Trọn bộ {grammarIndex.length} chuyên đề ngữ pháp cốt lõi phủ kín từ HSK 1 đến văn viết học thuật HSK 7–9 (C1–C2) do NopoChin biên soạn riêng cho người học Việt Nam.</div>
    </div>
  );
}
