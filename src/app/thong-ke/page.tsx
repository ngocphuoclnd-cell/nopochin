import type { Metadata } from "next";
import { StatsView } from "@/components/stats/StatsView";

export const metadata: Metadata = {
  title: "Thống kê học tập",
  description: "Theo dõi chuỗi ngày học, biểu đồ nhiệt 15 tuần, tỷ lệ chính xác, lịch sử thi thử HSK và danh sách từ khó cần ôn lại.",
};

export default function StatsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Tiến bộ của bạn</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Thống kê</h1>
      </div>
      <StatsView />
    </div>
  );
}
