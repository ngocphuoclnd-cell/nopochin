import { describe, expect, it } from "vitest";
import { newCard, review, isDue, Rating, previewIntervals, formatInterval } from "@/lib/srs";
import { computeStreak, starsFor } from "@/store/progress";
import { buildLessonQuiz, buildQuestion, meaningOf } from "@/lib/quiz";
import { compareHanzi } from "@/lib/speech";
import { parseLine } from "@/components/review/DeckEditor";
import type { Word } from "@/lib/types";

describe("FSRS", () => {
  const t0 = new Date("2026-12-19T08:00:00");
  it("thẻ mới đến hạn ngay", () => {
    expect(isDue(newCard(t0), t0)).toBe(true);
  });
  it("chấm Lại thì gặp lại trong ngày, Dễ thì giãn ra nhiều ngày", () => {
    const again = review(newCard(t0), Rating.Again, t0);
    const easy = review(newCard(t0), Rating.Easy, t0);
    const dAgain = new Date(again.due).getTime() - t0.getTime();
    const dEasy = new Date(easy.due).getTime() - t0.getTime();
    expect(dAgain).toBeLessThan(86400000);
    expect(dEasy).toBeGreaterThan(86400000);
    expect(dEasy).toBeGreaterThan(dAgain);
  });
  it("khoảng ôn tăng dần khi nhớ tốt liên tục", () => {
    let c = review(newCard(t0), Rating.Good, t0);
    let now = new Date(c.due);
    c = review(c, Rating.Good, now);
    const first = new Date(c.due).getTime() - now.getTime();
    now = new Date(c.due);
    c = review(c, Rating.Good, now);
    const second = new Date(c.due).getTime() - now.getTime();
    expect(second).toBeGreaterThan(first);
  });
  it("xem trước 4 khoảng thời gian", () => {
    const p = previewIntervals(newCard(t0), t0);
    expect(Object.keys(p)).toHaveLength(4);
    expect(formatInterval(30 * 60000)).toBe("30 phút");
    expect(formatInterval(3 * 86400000)).toBe("3 ngày");
  });
});

describe("chuỗi ngày & sao", () => {
  it("đếm chuỗi liên tiếp, giữ chuỗi nếu hôm nay chưa học", () => {
    const xp = { "2026-12-16": 10, "2026-12-17": 5, "2026-12-18": 20 };
    expect(computeStreak(xp, "2026-12-18")).toBe(3);
    expect(computeStreak(xp, "2026-12-19")).toBe(3);
    expect(computeStreak(xp, "2026-12-20")).toBe(0);
    expect(computeStreak({ ...xp, "2026-12-15": 0 }, "2026-12-18")).toBe(3);
  });
  it("chấm sao theo điểm", () => {
    expect(starsFor(0.79)).toBe(0);
    expect(starsFor(0.8)).toBe(1);
    expect(starsFor(0.9)).toBe(2);
    expect(starsFor(1)).toBe(3);
  });
});

const mk = (i: number, hz: string, py: string, vi: string): Word => ({ id: `h1-${i}`, hz, py, pn: "", vi: [vi], en: [], lv: 1 });
const words = [
  mk(1, "我", "wǒ", "tôi"), mk(2, "你", "nǐ", "bạn"), mk(3, "他", "tā", "anh ấy"), mk(4, "好", "hǎo", "tốt"),
  mk(5, "学生", "xué sheng", "học sinh"), mk(6, "老师", "lǎo shī", "giáo viên"), mk(7, "朋友", "péng you", "bạn bè"),
  mk(8, "喝", "hē", "uống"), mk(9, "吃", "chī", "ăn"), mk(10, "水", "shuǐ", "nước"),
];

describe("quiz", () => {
  it.each([
    ["他", "她", "tā"], ["像", "向", "xiàng"], ["急", "极", "jí"],
    ["敢", "感", "gǎn"], ["有力", "有利", "yǒu lì"], ["捅", "筒", "tǒng"],
  ])("không dùng %s và %s làm hai đáp án cùng âm trong câu nghe", (hz, alt, py) => {
    const correct = mk(21, hz, py, "đúng");
    const twin = mk(22, alt, py.toUpperCase().normalize("NFD"), "đồng âm");
    const pool = [correct, twin, words[0], words[1], words[3]];
    const q = buildQuestion(correct, "audio2zh", pool, 0);
    expect(q.type).toBe("audio2zh");
    expect(q.options).toHaveLength(4);
    expect(q.options).not.toContain(alt);
    expect(buildQuestion(correct, "audio2zh", pool.slice(0, 4), 0).type).toBe("zh2vi");
  });

  it("giữ thanh khác và bỏ cách viết thanh nhẹ bằng số 5", () => {
    const target = mk(20, "吗", "ma", "không");
    const pool = [target, mk(21, "嘛", "ma5", "mà"), mk(22, "妈", "mā", "mẹ"), ...words.slice(0, 2)];
    const q = buildQuestion(target, "audio2zh", pool, 0);
    expect(q.options).toContain("妈");
    expect(q.options).not.toContain("嘛");
  });

  it("câu trắc nghiệm có 4 phương án không trùng, đúng 1 đáp án", () => {
    for (const type of ["zh2vi", "vi2zh", "audio2zh"] as const) {
      const q = buildQuestion(words[0], type, words, 0);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options!.filter((o) => o === q.answer)).toHaveLength(1);
    }
  });
  it("bài tập bài học đủ số câu và phủ mọi từ", () => {
    const qs = buildLessonQuiz(words, words, 15);
    expect(qs).toHaveLength(15);
    expect(new Set(qs.map((q) => q.word.id)).size).toBe(10);
  });
  it("rút gọn nghĩa", () => {
    expect(meaningOf(mk(0, "他", "tā", "anh ấy; ông ấy (dùng cho bất kỳ giới tính nào khi giới tính không q…"))).toBe("anh ấy; ông ấy");
  });
});

describe("tiện ích khác", () => {
  it("so khớp chữ Hán khi shadowing", () => {
    const r = compareHanzi("我是越南人。", "我是越南人");
    expect(r.score).toBe(1);
    const r2 = compareHanzi("我是越南人", "我是男人");
    expect(r2.score).toBeCloseTo(0.6);
    expect(r2.matched).toEqual([true, true, false, false, true]);
  });
  it("tách dòng khi dán danh sách thẻ", () => {
    expect(parseLine("学习 | xué xí | học tập")).toMatchObject({ front: "学习", pinyin: "xué xí", back: "học tập" });
    expect(parseLine("老师\tthầy cô giáo")).toMatchObject({ front: "老师", back: "thầy cô giáo" });
    expect(parseLine("朋友, bạn bè")).toMatchObject({ front: "朋友", back: "bạn bè" });
    expect(parseLine("")).toBeNull();
  });
});
