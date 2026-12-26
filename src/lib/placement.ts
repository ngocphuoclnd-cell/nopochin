// Bộ Chẩn đoán Định vị Nhanh 60 giây (6 câu leo thang HSK 1 -> HSK 7–9)
// Giúp người học đã có nền tảng bỏ qua cấp cơ bản và nhảy thẳng vào đúng chặng phù hợp.

export interface PlacementQuestion {
  id: string;
  level: number; // 1..7 (7 = HSK 7–9)
  levelTag: string;
  promptVi: string;
  zh: string;
  options: string[];
  answer: number;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: "pl-1",
    level: 1,
    levelTag: "HSK 1",
    promptVi: "Câu sau có nghĩa là gì?",
    zh: "请问，火车站怎么走？",
    options: [
      "Xin hỏi, ga tàu hỏa đi đường nào?",
      "Xin hỏi, vé tàu hỏa bao nhiêu tiền?",
      "Tàu hỏa mấy giờ khởi hành?",
      "Tôi muốn đến sân bay bằng tàu.",
    ],
    answer: 0,
  },
  {
    id: "pl-2",
    level: 2,
    levelTag: "HSK 2",
    promptVi: "Chọn từ đúng điền vào chỗ trống:",
    zh: "今天___昨天冷得多，你多穿点儿衣服吧。",
    options: ["比", "跟", "把", "被"],
    answer: 0,
  },
  {
    id: "pl-3",
    level: 3,
    levelTag: "HSK 3",
    promptVi: "Câu chữ 把 nào đúng ngữ pháp tiếng Trung nhất?",
    zh: "Hãy gửi bản tài liệu này cho Giám đốc Vương.",
    options: [
      "请把这份文件发给王经理。",
      "请发把这份文件给王经理。",
      "请把这份文件发。",
      "把请这份文件给王经理发。",
    ],
    answer: 0,
  },
  {
    id: "pl-4",
    level: 4,
    levelTag: "HSK 4",
    promptVi: "Chọn cặp liên từ đúng ngữ cảnh:",
    zh: "___你已经答应负责这个项目，___应该全力以赴按时完成。",
    options: ["既然…就…", "虽然…可是…", "不仅…而且…", "宁可…也不…"],
    answer: 0,
  },
  {
    id: "pl-5",
    level: 5,
    levelTag: "HSK 5–6",
    promptVi: "Chọn từ chuẩn sắc thái và kết hợp từ (近义词):",
    zh: "这套教材非常适合初学者，但价格___贵了一点儿。",
    options: ["未免", "避免", "以免", "幸免"],
    answer: 0,
  },
  {
    id: "pl-6",
    level: 7,
    levelTag: "HSK 7–9",
    promptVi: "Câu văn viết học thuật/thương mại sau nhấn mạnh điều gì?",
    zh: "鉴于近期国际供应链大幅波动，双方一致同意调整交货期限，以降低履约风险。",
    options: [
      "Xét chuỗi cung ứng toàn cầu biến động mạnh, hai bên thống nhất điều chỉnh hạn giao hàng để giảm rủi ro hợp đồng.",
      "Hai bên quyết định hủy bỏ hoàn toàn hợp đồng vì giá vận chuyển tăng cao.",
      "Bên bán tự ý thay đổi ngày giao hàng mà không cần sự đồng ý của đối tác.",
      "Chuỗi cung ứng quốc tế đã ổn định trở lại nên hai bên tăng gấp đôi sản lượng.",
    ],
    answer: 0,
  },
];

export interface PlacementResult {
  level: number;        // 1..7 (cấp khuyến nghị bắt đầu)
  correctCount: number;
  total: number;
  skipLevels: number[]; // danh sách các cấp dưới tự động mở khóa
  badgeVi: string;
  summaryVi: string;
}

/**
 * Tính cấp HSK xuất phát dựa trên số câu đúng và trần liên tiếp (ceiling):
 * - 0–1 đúng -> HSK 1 (nhập môn / cơ bản)
 * - 2 đúng   -> HSK 2 (mở khóa HSK 1)
 * - 3 đúng   -> HSK 3 (mở khóa HSK 1–2)
 * - 4 đúng   -> HSK 4 (mở khóa HSK 1–3)
 * - 5 đúng   -> HSK 5 (mở khóa HSK 1–4)
 * - 6/6 đúng -> HSK 6 (mở khóa HSK 1–5; sẵn sàng bước vào C1–C2 & HSK 7–9)
 */
export function computePlacementLevel(answers: (number | null)[]): PlacementResult {
  const total = PLACEMENT_QUESTIONS.length;
  let correctCount = 0;
  let highestCorrectLevel = 0;

  PLACEMENT_QUESTIONS.forEach((q, idx) => {
    if (answers[idx] === q.answer) {
      correctCount++;
      highestCorrectLevel = Math.max(highestCorrectLevel, q.level);
    }
  });

  let level = 1;
  if (correctCount >= 6) level = 6;
  else if (correctCount === 5) level = 5;
  else if (correctCount === 4) level = 4;
  else if (correctCount === 3) level = 3;
  else if (correctCount === 2 && highestCorrectLevel >= 2) level = 2;

  const skipLevels = Array.from({ length: Math.max(0, level - 1) }, (_, i) => i + 1);

  const badgeMap: Record<number, string> = {
    1: "Nền tảng · HSK 1",
    2: "Sơ cấp · HSK 2",
    3: "Sơ – Trung cấp · HSK 3",
    4: "Trung cấp · HSK 4",
    5: "Trung – Cao cấp · HSK 5",
    6: "Cao cấp C1–C2 · HSK 6–9",
  };

  const summaryMap: Record<number, string> = {
    1: "Bạn nên bắt đầu chắc từ HSK 1 (hoặc Nhập môn 7 ngày nếu chưa vững Pinyin & thanh điệu).",
    2: "Bạn đã nắm nền tảng HSK 1! Hệ thống sẽ tự mở khóa HSK 1 để bạn đi thẳng vào HSK 2.",
    3: "Nền tảng sơ cấp rất tốt! Hệ thống mở khóa HSK 1–2 để bạn chinh phục HSK 3 và câu chữ 把/被.",
    4: "Trình độ Trung cấp vững! Hệ thống mở khóa HSK 1–3 để bạn tăng tốc HSK 4, Đọc hiểu & Đồng nghĩa.",
    5: "Trình độ khá cao! Hệ thống mở khóa HSK 1–4 để bạn tập trung HSK 5, Văn viết 书面语 & Biên dịch AI.",
    6: "Xuất sắc 6/6! Hệ thống mở khóa HSK 1–5 để bạn tiến thẳng vào HSK 6–9 (Phòng Đọc Mở, 缩写 & Nghị luận C1–C2).",
  };

  return {
    level,
    correctCount,
    total,
    skipLevels,
    badgeVi: badgeMap[level],
    summaryVi: summaryMap[level],
  };
}
