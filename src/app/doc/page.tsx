import Link from "next/link";
import type { Metadata } from "next";
import { Sparkles, ArrowRight } from "lucide-react";
import index from "@/data/reading-index.json";
import { levelLabel, LEVEL_COLORS } from "@/lib/levels";
import { ReadBadge } from "@/components/reader/ReadBadge";

export const metadata: Metadata = {
  title: "Đọc & Nghe phân cấp HSK 1–9",
  description: "26 bài đọc hiểu tiếng Trung phân cấp từ HSK 1 đến HSK 7–9 cùng Phòng Đọc Mở tự dán bất kỳ văn bản nào kèm pinyin, Hán Việt và lưu ôn tập FSRS.",
};

export default function ReadingListPage() {
  const levels = [...new Set(index.map((d) => d.level))];
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-10">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Học qua đầu vào dễ hiểu</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Đọc & Nghe</h1>
        <p className="text-muted mt-2 max-w-3xl">Bài đọc phân cấp từ HSK 1 đến HSK 7–9 viết riêng cho người Việt, kết hợp <b>Phòng Đọc Mở</b> để đọc bất kỳ bài báo, truyện hay tài liệu thực tế nào.</p>
      </div>
      <Link
        href="/doc/tu-nhap/"
        data-testid="open-immersion-reader"
        className="card p-5 md:p-6 bg-primary text-on-primary pattern-cloud flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:shadow-lg transition"
      >
        <div className="space-y-1">
          <div className="pill bg-white/15 text-gold border border-gold/30"><Sparkles size={13} /> Mới · Immersion Studio (HSK 1–9+)</div>
          <div className="text-xl md:text-2xl font-extrabold">Phòng Đọc Mở — Dán bất kỳ văn bản tiếng Trung nào</div>
          <p className="text-sm text-on-primary/80">Tự tách từ offline tức thì, đo % từ vựng HSK 1–9, tô nổi từ khó/chưa học, chạm tra 122k từ & lưu thẳng vào FSRS.</p>
        </div>
        <span className="btn btn-gold shrink-0">Mở Phòng Đọc Mở <ArrowRight size={16} /></span>
      </Link>
      {levels.map((lv) => (
        <section key={lv} className="space-y-4">
          <h2 className="text-2xl font-extrabold flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl grid place-items-center text-white text-base" style={{ background: LEVEL_COLORS[lv] }}>{lv}</span>
            {levelLabel(lv)}
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {index.filter((d) => d.level === lv).map((d) => (
              <Link key={d.slug} href={`/doc/${d.slug}`} className="card p-5 hover:shadow-lg hover:-translate-y-0.5 transition flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="pill bg-bg-soft text-muted">{d.topic}</span>
                  <ReadBadge slug={d.slug} />
                </div>
                <div className="han text-2xl font-bold mt-3">{d.title}</div>
                <div className="font-semibold text-sm">{d.titleVi}</div>
                <p className="text-xs text-muted mt-2 flex-1">{d.summary}</p>
                <div className="text-xs text-muted mt-3">{d.charCount} chữ · ~{Math.max(1, Math.round(d.charCount / 80))} phút</div>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <div className="card p-5 text-sm text-muted border-dashed">
        {index.length} bài đọc phân cấp phủ trọn từ HSK 1 đến HSK 7–9 do NopoChin tự biên soạn với chủ đề gần gũi người học Việt Nam, dùng từ vựng đúng chuẩn HSK 3.0.
      </div>
    </div>
  );
}
