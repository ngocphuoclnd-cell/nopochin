export const MOCK_PASS = 0.6;
export const LESSON_PASS = 0.8;

export const passedMock = (score: number) => score >= MOCK_PASS;

// Mỗi bài thi có ID riêng. Tin điểm gốc kể cả khi dữ liệu cũ dùng ngưỡng bài học.
export function normalizeMock<T extends { best?: number; passed?: boolean; mockRule?: number }>(id: string, entry: T): T {
  if (!id.startsWith("m:") || typeof entry.best !== "number") return entry;
  return { ...entry, mockRule: 1, passed: passedMock(entry.best) };
}

export function getMockHistory(lessons: Record<string, { best?: number }>) {
  return Object.entries(lessons)
    .filter(([key]) => key.startsWith("m:"))
    .map(([key, { best = 0 }]) => {
      const [, lvRaw = "hsk1", atRaw = "0"] = key.split(":");
      // 179/300 không được làm tròn thành "60% · Chưa đạt".
      const rounded = Math.round(best * 100);
      const percent = !passedMock(best) && rounded === MOCK_PASS * 100 ? (best * 100).toFixed(1) : String(rounded);
      return { key, percent, level: Number(lvRaw.replace("hsk", "")) || 1, at: Number(atRaw) || 0, best, passed: passedMock(best) };
    })
    .sort((a, b) => b.at - a.at);
}

export function mockOutcome(level: number, passed: boolean) {
  if (level === 7) return passed ? "Đạt mục tiêu luyện tập" : "Chưa đạt mục tiêu luyện tập";
  return passed ? "Đạt" : "Chưa đạt";
}
