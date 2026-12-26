import type { Metadata } from "next";
import { MockTest } from "@/components/mock/MockTest";

export const metadata: Metadata = {
  title: "Thi thử HSK 1–6 và luyện tập rút gọn HSK 7–9",
  description: "Đề luyện thi HSK 1–9 có tính giờ (lên tới 90 phút): nghe, đọc, viết, chấm điểm từng phần. HSK 7–9 có thêm bài tự đánh giá dịch, nói và viết dài.",
};

export default function MockPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-8">
      <MockTest />
    </div>
  );
}
