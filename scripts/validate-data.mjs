// Kiểm tra tính toàn vẹn dữ liệu sau khi build. Chạy: npm run data:validate
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadSupplementalExamples } from "./advanced-examples.mjs";

const reviewed = JSON.parse(await readFile(path.resolve("content/reviewed-examples.json"), "utf8"));
const supplemental = await loadSupplementalExamples();
let supplementalCount = 0;
const checked = new Set();
const errors = [];
const warn = [];
const ids = new Set();
let total = 0, withVi = 0, withHv = 0, allEx = 0, allExVi = 0, hsk14Total = 0, hsk14Ex = 0;

for (let lv = 1; lv <= 7; lv++) {
  const d = JSON.parse(await readFile(path.resolve(`public/data/hsk/${lv}.json`), "utf8"));
  if (!d.lessons?.length) errors.push(`HSK ${lv}: không có bài nào`);
  d.lessons.forEach((l, i) => {
    if (l.index !== i + 1) errors.push(`${l.id}: sai số thứ tự`);
    if (l.words.length < 5 || l.words.length > 15) warn.push(`${l.id}: ${l.words.length} từ`);
    for (const w of l.words) {
      total++;
      if (ids.has(w.id)) errors.push(`Trùng id ${w.id}`);
      ids.add(w.id);
      if (!w.hz || !w.py) errors.push(`${w.id}: thiếu chữ Hán hoặc pinyin`);
      if (!w.vi.length && !w.en.length) errors.push(`${w.id} ${w.hz}: không có nghĩa`);
      if (/^[A-ZĀÁǍÀ]/.test(w.py) && lv <= 2 && !/中国|中文|汉语|星期/.test(w.hz)) warn.push(`${w.id} ${w.hz}: pinyin viết hoa "${w.py}"`);
      if (w.vi.length) withVi++;
      else errors.push(`${w.id} ${w.hz}: thiếu nghĩa tiếng Việt`);
      if (w.hv) withHv++;
      if (lv <= 4) {
        hsk14Total++;
        if (w.ex?.length) hsk14Ex++;
      }
      const expected = lv >= 5 && supplemental.get(w.hz);
      if (!w.ex?.length) errors.push(`${w.id}: thiếu ví dụ`);
      if (expected) {
        supplementalCount++;
        const ex = w.ex?.[0];
        if (w.ex?.length !== 1 || ex?.zh !== expected.zh || ex?.py !== expected.py ||
            ex?.vi !== expected.vi || ex?.at !== expected.at) {
          errors.push(`${w.id}: ví dụ HSK 5–9 khác bản nguồn`);
        }
      }
      for (const e of w.ex ?? []) {
        allEx++;
        if (e.at !== undefined) {
          const marked = e.zh.slice(0, e.at) + `[${w.hz}]` + e.zh.slice(e.at + w.hz.length);
          if (!Number.isInteger(e.at) || e.at < 0 || !e.zh.startsWith(w.hz, e.at) ||
              (!expected && (reviewed[w.hz]?.[0] !== marked || reviewed[w.hz]?.[1] !== e.vi))) {
            errors.push(`${w.id}: vị trí điền từ chưa được duyệt`);
          }
          checked.add(w.hz);
        }
        if (e.vi) allExVi++;
        else errors.push(`${w.id} ${w.hz}: câu ví dụ thiếu dịch tiếng Việt "${e.zh}"`);
      }
    }
  });
}

for (const key of Object.keys(reviewed)) if (!checked.has(key)) errors.push(`Thiếu ví dụ đã duyệt: ${key}`);
if (supplementalCount !== supplemental.size) errors.push("Thiếu từ đích trong bộ ví dụ HSK 5–9");
if (hsk14Total !== hsk14Ex) errors.push("Thiếu ví dụ HSK 1–4");
const dict = JSON.parse(await readFile(path.resolve("public/data/dict.json"), "utf8"));
if (dict.length < 100000) errors.push(`Từ điển quá ít mục: ${dict.length}`);
const dictCore = JSON.parse(await readFile(path.resolve("public/data/dict-core.json"), "utf8"));
if (dictCore.length < 25000) errors.push(`dict-core quá ít mục: ${dictCore.length}`);
const mockSrc = JSON.parse(await readFile(path.resolve("public/data/mock-src.json"), "utf8"));
if (!mockSrc.dialogues?.length || !mockSrc.passages?.length) errors.push("mock-src thiếu hội thoại hoặc đoạn văn");
const grammar = JSON.parse(await readFile(path.resolve("src/data/grammar.json"), "utf8"));
if (grammar.length < 95) errors.push(`Ngữ pháp thiếu điểm HSK 4–6: ${grammar.length}`);
for (const g of grammar) {
  for (const q of g.quiz) if (q.answer < 0 || q.answer >= q.options.length) errors.push(`Ngữ pháp ${g.slug}: đáp án ngoài phạm vi`);
}
const readings = JSON.parse(await readFile(path.resolve("src/data/reading-index.json"), "utf8"));
const dialogues = JSON.parse(await readFile(path.resolve("src/data/dialogues-index.json"), "utf8"));

const pct = (n) => `${((n / total) * 100).toFixed(1)}%`;
const pctAllEx = allEx ? `${((allExVi / allEx) * 100).toFixed(1)}%` : "0%";
console.log(`Tổng ${total} từ · nghĩa Việt ${withVi}/${total} (${pct(withVi)}) · Hán Việt ${pct(withHv)} · ví dụ HSK 1–4: ${hsk14Ex}/${hsk14Total} · dịch ví dụ HSK 1–9: ${allExVi}/${allEx} (${pctAllEx})`);
console.log(`Từ điển ${dict.length} mục (core ${dictCore.length}) · ngữ pháp ${grammar.length} điểm · bài đọc ${readings.length} · giao tiếp ${dialogues.length} · thi thử ${mockSrc.dialogues.length} hội thoại / ${mockSrc.passages.length} đoạn`);
if (warn.length) console.log(`Cảnh báo (${warn.length}):\n  ` + warn.slice(0, 15).join("\n  "));
if (errors.length) {
  console.error(`LỖI (${errors.length}):\n  ` + errors.slice(0, 30).join("\n  "));
  process.exit(1);
}
console.log("✓ Dữ liệu hợp lệ");
