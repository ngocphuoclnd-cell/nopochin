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

/** Check a surprising early miss once, using the other prompt at that level. */
export function placementConfirmation(answers: (number | null)[], questions: PlacementQuestion[]) {
  if (questions.length !== PLACEMENT_QUESTIONS.length || answers.length !== questions.length || answers.includes(null)) return;
  const hits = questions.map((q, i) => answers[i] === q.answer);
  const gap = hits.indexOf(false);
  if (gap < 0 || hits.filter(Boolean).length < 4 || hits.slice(gap + 1).filter(Boolean).length < 2) return;
  return questions[gap].id === ALTERNATES[gap].id ? PLACEMENT_QUESTIONS[gap] : ALTERNATES[gap];
}

export function computePlacementLevel(
  answers: (number | null)[],
  questions = PLACEMENT_QUESTIONS,
): PlacementResult {
  const total = questions.length;
  const correct = questions.map((q, i) => answers[i] === q.answer);
  const correctCount = correct.filter(Boolean).length;
  const n = PLACEMENT_QUESTIONS.length;
  const baseline = correct.slice(0, n);
  const ceiling = baseline.filter(Boolean).length;
  const check = placementConfirmation(answers.slice(0, n), questions.slice(0, n));
  if (check && questions[n]?.id === check.id && correct[n]) baseline[baseline.indexOf(false)] = true;
  const gap = baseline.indexOf(false);
  const level = Math.max(1, Math.min(ceiling, gap < 0 ? n : gap + 1));
  return {
    level, correctCount, total,
    skipLevels: Array.from({ length: level - 1 }, (_, i) => i + 1),
    badgeVi: level === 1 ? "Gợi ý từ Nền tảng · HSK 1" : `Gợi ý bắt đầu ở HSK ${level}`,
    summaryVi: "Bài ngắn này chỉ kiểm tra một số kỹ năng đọc và dùng từ. Kết quả chưa đánh giá nghe, nói hay viết. Bạn có thể đổi mốc mà vẫn giữ tiến độ.",
  };
}
