import type { Metadata } from "next";
import { SyllabusDeck } from "@/components/roadmap/SyllabusDeck";
import { LevelOverview } from "@/components/roadmap/LevelOverview";
import { RoadmapTabs } from "@/components/roadmap/RoadmapTabs";

export const metadata: Metadata = {
  title: "Lộ trình HSK 3.0",
  description: "10.057 từ vựng HSK 3.0 từ cấp 1 đến cấp 7–9 chia thành các bài khoảng 10 từ theo tần suất, kèm âm Hán Việt, bài tập 8 dạng và thi vượt cấp.",
};

export default function RoadmapPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Lộ trình HSK 3.0 (chuẩn thi từ 12/2026)</div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Chọn cấp độ</h1>
          <p className="text-muted mt-2 max-w-2xl">Mỗi bài khoảng 10 từ, sắp xếp theo tần suất sử dụng — từ hay dùng nhất học trước. Học thẻ → làm bài tập ≥ 80% để mở bài tiếp theo. Đã biết rồi? Làm bài thi vượt cấp.</p>
        </div>
        <RoadmapTabs active="vocab" />
      </div>
      <SyllabusDeck />
      <LevelOverview />
    </div>
  );
}
