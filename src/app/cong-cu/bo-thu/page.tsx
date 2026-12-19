import type { Metadata } from "next";
import { RadicalExplorer } from "@/components/tools/RadicalExplorer";

export const metadata: Metadata = {
  title: "Bảng Bộ thủ chữ Hán & Chiết tự",
  description: "Học 60 bộ thủ chữ Hán cốt lõi (chiếm hơn 90% chữ HSK), biến thể ghép chữ, tên gọi tiếng Việt, mẹo nhớ chiết tự và bài tập trắc nghiệm bộ thủ.",
};

export default function RadicalsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Nhớ chữ Hán gấp 3 lần nhờ chiết tự</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Bộ thủ & Chiết tự</h1>
        <p className="text-muted mt-2 max-w-3xl">
          Chữ Hán không phải những nét vẽ ngẫu nhiên: hơn 90% chữ trong HSK được ghép từ <b>60 bộ thủ cốt lõi</b> chỉ ý nghĩa (nước 氵, tay 扌, lời nói 讠, trái tim 忄…) kết hợp với phần gợi âm. Nắm chắc bộ thủ giúp bạn đoán nghĩa và nhớ mặt chữ ngay lần đầu gặp.
        </p>
      </div>
      <RadicalExplorer />
    </div>
  );
}
