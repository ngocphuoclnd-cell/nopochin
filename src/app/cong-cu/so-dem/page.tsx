import type { Metadata } from "next";
import { NumberTrainer } from "@/components/tools/NumberTrainer";

export const metadata: Metadata = { title: "Luyện số – giờ – ngày" };

export default function NumberPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Kỹ năng sống còn khi giao tiếp</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Luyện số – giờ – ngày</h1>
        <p className="text-muted mt-2">Hỏi giá, đọc số điện thoại, hẹn giờ, nói ngày tháng — người mới học hay “đứng hình” nhất ở phần này. Câu hỏi được tạo ngẫu nhiên không giới hạn.</p>
      </div>
      <NumberTrainer />
    </div>
  );
}
