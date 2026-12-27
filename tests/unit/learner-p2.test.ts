import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lessonId, LEVELS, POS_VI, posLabel } from "@/lib/levels";
import type { LevelData } from "@/lib/types";
import { buildMockTest, mockHistory, type MockSource } from "@/lib/mockTest";
import { computePlacementLevel, createPlacement, placementConfirmation } from "@/lib/placement";
import { resolveNextHskTarget } from "@/lib/nextLesson";
import { computeTodayPlan } from "@/lib/todayPlan";
import { mergeProgress, compactStateForCloud } from "@/lib/syncMerge";
import { INITIAL_PROGRESS_DATA, useProgress, parseBackup } from "@/store/progress";
import { accrueStarter, resetWriter } from "@/lib/activityCounters";
import { todayKey } from "@/lib/date";

const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8"));
const lessons = LEVELS.flatMap(l => read<LevelData>(`public/data/hsk/${l.level}.json`).lessons);
const words = lessons.flatMap(l => l.words);

it("toàn bộ mã từ loại đều có nhãn tiếng Việt", () => {
  const codes = new Set(words.flatMap(w => w.pos ?? []));
  expect([...codes].filter(k => !Object.hasOwn(POS_VI, k) || !POS_VI[k].trim())).toEqual([]);
  expect(posLabel(["cc", "u"])).toBe("liên từ đẳng lập · trợ từ");
  expect(posLabel(["unknown", "qv"])).toBe("động lượng từ");
});

it("11.000 mục có nghĩa, số thứ tự ổn định và thẻ chính không đổi mã", () => {
  const catalog = read<[string,string,string,string,string | null,number | null,boolean][]>("public/data/syllabus.json");
  const source = read<string[][]>("content/syllabus.json");
  const byName = new Map(lessons.flatMap(l => l.words.map(w => [w.hz, [w.id, l.index]] as const)));
  const meanings = new Map<string, Set<string>>();
  const extra = catalog.filter(e => !e[4]);
  expect(catalog).toHaveLength(11000);
  expect(source).toHaveLength(catalog.length);
  expect(LEVELS.map(l => extra.filter(e => e[0].startsWith(String(l.level))).length)).toEqual([6,0,4,18,32,93,686]);
  expect(extra.slice(0, 6).map(e => e[1])).toEqual(["没事","哪个","那个","你好","一下","这个"]);
  for (const [i, [level,hz,py,vi,id,lesson,multi]] of catalog.entries()) {
    if (!vi || !py || /汉考国际/.test(py) || source[i].slice(0,3).join() !== [level,hz,py].join()) throw Error(`Mục ${i+1}${hz}${py}${vi}`);
    const match = byName.get(hz);
    if (id !== (match?.[0] ?? null) || lesson !== (match?.[1] ?? null)) throw Error(hz);
    if (multi) {
      const group = meanings.get(hz) ?? new Set();
      group.add(vi);
      meanings.set(hz, group);
    }
  }
  expect(new Set(catalog.map(e => e[1])).size).toBe(10896);
  expect(meanings.size).toBe(99);
  expect([...meanings.values()].reduce((n, group) => n + group.size, 0)).toBe(203);
});

it("đạt lần đầu, làm lại, trượt, ôn ngày khác và hợp nhất âm tiết", () => {
  useProgress.setState(INITIAL_PROGRESS_DATA);
  try {
    const { submitStarter, hearSyllable } = useProgress.getState();
    expect(submitStarter("starter-1", 3, 5)).toBe(false);
    expect(submitStarter("starter-1", 4, 5)).toBe(true);
    expect(submitStarter("starter-1", 5, 5)).toBe(false);
    expect(submitStarter("starter-1", 1, 5)).toBe(false);
    const day = todayKey();
    expect(useProgress.getState().lessons["starter-1"]).toMatchObject({ passed: true, best: 1, stars: 3 });
    expect(useProgress.getState().activity[day]).toMatchObject({ learn: 1, answered: 20, correct: 13 });
    expect(useProgress.getState().xp).toBe(25);
    useProgress.setState({ sounds: { date: "2020-02-01", keys: ["ba"] } });
    ["ma","ma","da"].forEach(hearSyllable);
    const sounds = useProgress.getState().sounds;
    expect(sounds?.keys).toEqual(["ma","da"]);
    const merged = mergeProgress({ sounds }, { sounds: { date: day, keys: ["ma","ba","pa","ta"] } });
    expect(parseBackup(compactStateForCloud(merged))?.sounds?.keys).toEqual(["ba","da","ma","pa","ta"]);
  } finally { useProgress.setState(INITIAL_PROGRESS_DATA); }
});

it("hai thiết bị học ngoại tuyến vẫn chỉ nhận một lần thưởng mỗi bài", () => {
  const profile = (day: string) => {
    resetWriter();
    return { ...INITIAL_PROGRESS_DATA, ...accrueStarter(INITIAL_PROGRESS_DATA, day, "starter-1", 4, 5, true) };
  };
  const first = profile("2026-12-01");
  for (const day of ["2026-12-01", "2026-12-02"]) {
    const later = profile(day);
    const merged = mergeProgress(later, first);
    expect(merged.xpByDay).toEqual({ "2026-12-01": 25 });
    expect(Object.values(merged.activity).reduce((n, v) => n + v.answered, 0)).toBe(10);
    expect(Object.values(merged.activity).reduce((n, v) => n + v.learn, 0)).toBe(1);
    expect(mergeProgress(merged, later).xp).toBe(25);
  }
});

it("mốc cuối lộ trình, miễn cấp và lỗ hổng từ bản lưu", () => {
  const progress = Object.fromEntries(lessons.map(l => [l.id, { passed: true, learned: true }]));
  const last = { level: 7, lesson: 488 };
  expect(resolveNextHskTarget(progress, last)).toMatchObject({ step: "complete", href: "/thi-thu/" });
  delete progress[lessonId(7, 430)];
  expect(resolveNextHskTarget(progress, last).lesson).toBe(430);
  delete progress[lessonId(3, 2)];
  expect(resolveNextHskTarget(progress, { level: 3, lesson: 10 }).lesson).toBe(2);
  expect(resolveNextHskTarget(progress, { level: 3, lesson: 10 }, {}, 5).level).toBe(7);
  const input = { totalCards: 0, dueNow: 0, nextLesson: last };
  expect(computeTodayPlan({ ...input, nextStep: "complete", today: { mock: 1 } })[1].done).toBe(true);
  expect(computeTodayPlan({ ...input, today: { read: 1 } })[2].done).toBe(false);
  expect(computeTodayPlan({ ...input, goal: "giao-tiep", today: { dialogue: 1 } })[2].done).toBe(true);
});

it("sai câu đầu có thể xác nhận lại nhưng không thể bỏ qua nếu vẫn sai", () => {
  for (const r of [0.1, 0.9]) {
    const questions = createPlacement(() => r);
    const answers = questions.map((q, i) => i ? q.answer : (q.answer + 1) % 4);
    const q = placementConfirmation(answers, questions)!;
    expect(q.zh).not.toBe(questions[0].zh);
    expect(computePlacementLevel([...answers, q.answer], [...questions, q]).level).toBe(5);
    expect(computePlacementLevel([...answers, (q.answer + 1) % 4], [...questions, q]).level).toBe(1);
    expect(placementConfirmation(questions.map(() => 0), questions)).toBeUndefined();
  }
});

it("lịch sử tránh trùng, câu hỏi cùng đoạn độc lập và có giải thích", () => {
  const source = read<MockSource>("public/data/mock-src.json");
  for (let level = 3; level <= 7; level++) {
    const pool = words.filter(w => level === 7 ? w.lv === 7 : w.lv <= level);
    const first = buildMockTest(level, pool, source, 123);
    const next = buildMockTest(level, pool, source, 123, mockHistory(first, []));
    const pair = first.filter(q => q.prompt);
    expect(pair).toHaveLength(2);
    expect(pair[1].text).toBe(pair[0].text);
    expect(pair[1].prompt).not.toBe(pair[0].prompt);
    expect(pair.every(q => q.explain && q.options?.includes(q.answer))).toBe(true);
    expect(next.find(q => q.prompt)?.text).not.toBe(pair[0].text);
    const used = new Set(first.filter(q => q.kind === "read-fill").map(q => q.text));
    expect(next.filter(q => q.kind === "read-fill" && used.has(q.text))).toHaveLength(0);
  }
});
