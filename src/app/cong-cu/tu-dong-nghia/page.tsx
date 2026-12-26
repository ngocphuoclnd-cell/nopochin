import type { Metadata } from "next";
import { SynonymExplorer } from "@/components/tools/SynonymExplorer";

export const metadata: Metadata = {
  title: "Phân biệt Từ đồng nghĩa (近义词) & Văn viết (书面语) HSK 3–9",
  description: "Phân biệt các cặp từ gần nghĩa tiếng Trung dễ nhầm nhất cho người Việt từ HSK 3 đến HSK 9, bảng nâng cấp khẩu ngữ lên văn viết và bài luyện điền từ ngữ cảnh.",
};

export default function SynonymsPage() {
  return <SynonymExplorer />;
}
