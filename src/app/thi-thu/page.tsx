import type { Metadata } from "next";
import { MockTest } from "@/components/mock/MockTest";

export const metadata: Metadata = {
  title: "Thi thử HSK 1–9 (chuẩn HSK 3.0)",
  description: "Đề luyện thi HSK 1–9 có tính giờ (lên tới 90 phút): nghe, đọc, viết, chấm điểm từng phần. Đề tự sinh mô phỏng dạng bài HSK 3.0.",
};

export default function MockPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-8">
      <MockTest />
    </div>
  );
}
