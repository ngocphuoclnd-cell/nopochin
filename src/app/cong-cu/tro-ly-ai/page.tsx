import type { Metadata } from "next";
import { AiTutorHub } from "@/components/ai/AiTutorHub";

export const metadata: Metadata = {
  title: "Trợ lý AI chấm đặt câu & Hội thoại nhập vai HSK",
  description: "Tự đặt câu tiếng Trung để AI sửa lỗi tư duy dịch từng chữ Việt – Trung và luyện đối thoại nhập vai tự do theo trần từ vựng HSK 1–6.",
};

export default function AiTutorPage() {
  return <AiTutorHub />;
}
