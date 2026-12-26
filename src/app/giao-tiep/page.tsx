import Link from "next/link";
import type { Metadata } from "next";
import index from "@/data/dialogues-index.json";
import { levelLabel, LEVEL_COLORS } from "@/lib/levels";
import { DialogueDone } from "@/components/dialogue/DialogueDone";

export const metadata: Metadata = {
  title: "Giao tiếp theo tình huống (Đời sống, Công sở & C1–C2)",
  description: "29 tình huống giao tiếp tiếng Trung thực tế từ HSK 1 đến HSK 6–9: đời sống, du lịch, thuê nhà, mua hàng Taobao/1688, phỏng vấn, đàm phán hợp đồng quốc tế & hội thảo học thuật.",
};

export default function DialogueListPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Nói được ngay ngoài đời & công sở</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Giao tiếp theo tình huống</h1>
        <p className="text-muted mt-2 max-w-3xl">
          {index.length} tình huống thực chiến từ du lịch, đời sống đến làm việc tại doanh nghiệp Trung Quốc, đàm phán hợp đồng B2B và hội thảo học thuật C1–C2. Mỗi bài gồm 4 bước:
          <b> Mẫu câu → Hội thoại → Nhập vai (bạn nói, máy nghe) → Bài tập</b>.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {index.map((d) => (
          <Link key={d.slug} href={`/giao-tiep/${d.slug}`} className="card p-5 hover:shadow-lg hover:-translate-y-0.5 transition flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <span className="w-9 h-9 rounded-xl grid place-items-center text-white font-extrabold text-sm" style={{ background: LEVEL_COLORS[d.level] }}>{String(d.order).padStart(2, "0")}</span>
              <DialogueDone slug={d.slug} />
            </div>
            <div className="font-extrabold mt-3 leading-snug">{d.title}</div>
            <div className="han-sans text-muted">{d.titleZh}</div>
            <p className="text-xs text-muted mt-2 flex-1">{d.summary}</p>
            <div className="flex flex-wrap gap-1.5 mt-3 text-[11px]">
              <span className="pill bg-primary-soft text-primary">{levelLabel(d.level)}</span>
              <span className="pill bg-bg-soft text-muted">{d.phraseCount} mẫu câu</span>
              <span className="pill bg-bg-soft text-muted">{d.lineCount} lượt thoại</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
