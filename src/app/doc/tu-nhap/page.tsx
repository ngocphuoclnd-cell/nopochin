import type { Metadata } from "next";
import { ImmersionReader } from "@/components/reader/ImmersionReader";

export const metadata: Metadata = {
  title: "Phòng Đọc Mở (Đọc Mọi Thứ) — Tách từ, Pinyin & Đo độ phủ HSK 1–9",
  description: "Dán bất kỳ bài báo, truyện, email hay tài liệu tiếng Trung nào để tách từ tức thì, xem Pinyin ngữ cảnh, Hán Việt, đo phân bổ cấp độ HSK 1–9 và lưu từ mới vào FSRS.",
};

export default function CustomReaderPage() {
  return <ImmersionReader />;
}
