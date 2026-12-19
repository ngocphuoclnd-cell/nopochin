// Kiểm tra tính toàn vẹn dữ liệu sau khi build. Chạy: npm run data:validate
import { readFile } from "node:fs/promises";
import path from "node:path";

const errors = [];
const warn = [];
const ids = new Set();
let total = 0, withVi = 0, withHv = 0, withEx = 0, hsk16Ex = 0, hsk16ExVi = 0;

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
      if (w.hv) withHv++;
      if (w.ex?.length) withEx++;
      if (lv <= 6) {
        for (const e of w.ex ?? []) {
          hsk16Ex++;
          if (e.vi) hsk16ExVi++;
        }
      }
    }
  });
}

const dict = JSON.parse(await readFile(path.resolve("public/data/dict.json"), "utf8"));
if (dict.length < 100000) errors.push(`Từ điển quá ít mục: ${dict.length}`);
const dictCore = JSON.parse(await readFile(path.resolve("public/data/dict-core.json"), "utf8"));
if (dictCore.length < 25000) errors.push(`dict-core quá ít mục: ${dictCore.length}`);
const mockSrc = JSON.parse(await readFile(path.resolve("public/data/mock-src.json"), "utf8"));
if (!mockSrc.dialogues?.length || !mockSrc.passages?.length) errors.push("mock-src thiếu hội thoại hoặc đoạn văn");
const grammar = JSON.parse(await readFile(path.resolve("src/data/grammar.json"), "utf8"));
if (grammar.length < 50) errors.push(`Ngữ pháp thiếu điểm HSK 3: ${grammar.length}`);
for (const g of grammar) {
  for (const q of g.quiz) if (q.answer < 0 || q.answer >= q.options.length) errors.push(`Ngữ pháp ${g.slug}: đáp án ngoài phạm vi`);
}

const pct = (n) => `${((n / total) * 100).toFixed(1)}%`;
const pct16 = hsk16Ex ? `${((hsk16ExVi / hsk16Ex) * 100).toFixed(1)}%` : "0%";
console.log(`Tổng ${total} từ · nghĩa Việt ${pct(withVi)} · Hán Việt ${pct(withHv)} · ví dụ ${pct(withEx)} · câu ví dụ HSK 1–6 có tiếng Việt ${hsk16ExVi}/${hsk16Ex} (${pct16})`);
console.log(`Từ điển ${dict.length} mục (core ${dictCore.length}) · ngữ pháp ${grammar.length} điểm · thi thử ${mockSrc.dialogues.length} hội thoại / ${mockSrc.passages.length} đoạn`);
if (warn.length) console.log(`Cảnh báo (${warn.length}):\n  ` + warn.slice(0, 15).join("\n  "));
if (errors.length) {
  console.error(`LỖI (${errors.length}):\n  ` + errors.slice(0, 30).join("\n  "));
  process.exit(1);
}
console.log("✓ Dữ liệu hợp lệ");
