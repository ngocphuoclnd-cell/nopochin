import type { Metadata } from "next";
import { StarterHub } from "@/components/starter/StarterHub";

export const metadata: Metadata = {
  title: "7 Ngày Nhập Môn Tiếng Trung Từ Số 0",
  description: "Lộ trình cầm tay chỉ việc 7 ngày cho người mới bắt đầu: 4 thanh điệu, âm bật hơi, âm cong lưỡi kèm sơ đồ vị trí lưỡi, 7 quy tắc bút thuận và 8 câu mở lời đầu tiên.",
};

export default function StarterCoursePage() {
  return <StarterHub />;
}
