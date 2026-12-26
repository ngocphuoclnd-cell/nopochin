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
      "Xin hỏi, vé tàu hỏa bao nhiêu tiền?",
      "Tàu hỏa mấy giờ khởi hành?",
      "Xin hỏi, ga tàu hỏa đi đường nào?",
      "Tôi muốn đến sân bay bằng tàu.",
    ],
    answer: 2,
  },
  {
    id: "pl-2",
    level: 2,
    levelTag: "HSK 2",
    promptVi: "Chọn từ đúng điền vào chỗ trống:",
    zh: "今天___昨天冷得多，你多穿点儿衣服吧。",
    options: ["跟", "比", "把", "被"],
    answer: 1,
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
    options: ["虽然…可是…", "不仅…而且…", "宁可…也不…", "既然…就…"],
    answer: 3,
  },
  {
    id: "pl-5",
    level: 5,
    levelTag: "HSK 5–6",
    promptVi: "Chọn từ chuẩn sắc thái và kết hợp từ (近义词):",
    zh: "这套教材非常适合初学者，但价格___贵了一点儿。",
    options: ["避免", "未免", "免除", "幸免"],
    answer: 1,
  },
  {
    id: "pl-6",
    level: 7,
    levelTag: "HSK 7–9",
    promptVi: "Câu văn viết học thuật/thương mại sau nhấn mạnh điều gì?",
    zh: "鉴于近期国际供应链大幅波动，双方一致同意调整交货期限，以降低履约风险。",
    options: [
      "Hai bên quyết định hủy bỏ hoàn toàn hợp đồng vì giá vận chuyển tăng cao.",
      "Bên bán tự ý thay đổi ngày giao hàng mà không cần sự đồng ý của đối tác.",
      "Xét chuỗi cung ứng toàn cầu biến động mạnh, hai bên thống nhất điều chỉnh hạn giao hàng để giảm rủi ro hợp đồng.",
      "Chuỗi cung ứng quốc tế đã ổn định trở lại nên hai bên tăng gấp đôi sản lượng.",
    ],
    answer: 2,
  },
];

const ALTERNATES: PlacementQuestion[] = [
  { ...PLACEMENT_QUESTIONS[0], id: "alt-1", zh: "请问，洗手间在哪儿？",
    options: ["Xin hỏi, nhà vệ sinh ở đâu?", "Bạn đi đâu vậy?", "Bạn tên gì?", "Bạn muốn rửa tay không?"], answer: 0 },
  { ...PLACEMENT_QUESTIONS[1], id: "alt-2", zh: "从我家___学校，走路只要十分钟。",
    options: ["跟", "被", "到", "把"], answer: 2 },
  { ...PLACEMENT_QUESTIONS[2], id: "alt-3", zh: "Hãy đóng cửa sổ lại.",
    options: ["把请窗户关上。", "请把窗户关上。", "请关把窗户上。", "请把关上窗户。"], answer: 1 },
  { ...PLACEMENT_QUESTIONS[3], id: "alt-4", zh: "___明天下雨，我们___要按计划出发。",
    options: ["即使…也…", "因为…但是…", "不但…才…", "虽然…所以…"], answer: 0 },
  { ...PLACEMENT_QUESTIONS[4], id: "alt-5", zh: "请提前备份文件，___数据丢失。",
    options: ["幸免", "不免", "难免", "以免"], answer: 3 },
  { ...PLACEMENT_QUESTIONS[5], id: "alt-6", zh: "为确保研究结论的可靠性，课题组决定扩大样本规模，并对原始数据进行交叉验证。",
    options: ["Nhóm bỏ dữ liệu gốc vì thiếu kinh phí.", "Nhóm tăng kích thước mẫu và kiểm chứng chéo dữ liệu gốc để đảm bảo độ tin cậy.", "Nhóm thu hẹp phạm vi và công bố kết quả ngay.", "Nghiên cứu đã dừng do thiếu mẫu."], answer: 1 },
];

/** Tạo một lần khi bắt đầu. Sáu vị trí đúng phân bổ 2/2/1/1, hai câu đầu khác nhau. */
export function createPlacement(random = Math.random): PlacementQuestion[] {
  function shuffle<T>(items: T[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  const first = shuffle([0, 1, 2, 3]);
  const positions = [...first, ...shuffle(first.slice(1)).slice(0, 2)];
  return PLACEMENT_QUESTIONS.map((base, i) => {
    const q = random() < 0.5 ? base : ALTERNATES[i];
    const options = shuffle(q.options.filter((_, j) => j !== q.answer));
    const answer = positions[i];
    options.splice(answer, 0, q.options[q.answer]);
    return { ...q, options, answer };
  });
}

export interface PlacementResult {
  level: number;        // 1..7 (cấp khuyến nghị bắt đầu)
  correctCount: number;
  total: number;
  skipLevels: number[]; // danh sách các cấp dưới tự động mở khóa
  badgeVi: string;
  summaryVi: string;
}

// Chỉ được bỏ qua một cấp nếu đã trả lời đúng câu nền tảng của chính cấp đó.
export function computePlacementLevel(
  answers: (number | null)[],
  questions = PLACEMENT_QUESTIONS,
): PlacementResult {
  const total = questions.length;
  const correct = questions.map((q, i) => answers[i] === q.answer);
  const correctCount = correct.filter(Boolean).length;
  const firstMiss = correct.indexOf(false);
  const level = Math.max(1, Math.min(correctCount, firstMiss < 0 ? total : firstMiss + 1));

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
