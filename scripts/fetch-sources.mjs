// Tải các nguồn dữ liệu mở về data-raw/ (chỉ dùng lúc build, không commit).
// Chạy: npm run data:fetch
import { mkdir, writeFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const RAW = path.resolve("data-raw");
const T = "https://downloads.tatoeba.org/exports/per_language";

const SOURCES = [
  // MIT - danh sách từ HSK 2.0 + 3.0
  ["hsk-complete.json", "https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.json"],
  // CC BY-SA 4.0 - từ điển Trung-Việt
  ["CVDICT.u8", "https://raw.githubusercontent.com/ph0ngp/CVDICT/main/CVDICT.u8"],
  // Arphic PL / LGPL - cấu tạo chữ, bộ thủ
  ["makemeahanzi-dictionary.txt", "https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt"],
  // Thiều Chửu - Hán Việt Tự Điển (tác phẩm đã thuộc phạm vi công cộng), bản số hóa CC0 của catusf/tudien
  ["TudienThienChuu.tab", "https://raw.githubusercontent.com/catusf/tudien/master/dict/TudienThienChuu.tab"],
  // Unicode License - âm Hán Việt dự phòng (kVietnamese)
  ["Unihan.zip", "https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip"],
  // CC BY 2.0 FR - câu ví dụ Tatoeba
  ["cmn_sentences.tsv.bz2", `${T}/cmn/cmn_sentences.tsv.bz2`],
  ["vie_sentences.tsv.bz2", `${T}/vie/vie_sentences.tsv.bz2`],
  ["eng_sentences.tsv.bz2", `${T}/eng/eng_sentences.tsv.bz2`],
  ["cmn-vie_links.tsv.bz2", `${T}/cmn/cmn-vie_links.tsv.bz2`],
  ["cmn-eng_links.tsv.bz2", `${T}/cmn/cmn-eng_links.tsv.bz2`],
];

await mkdir(RAW, { recursive: true });

for (const [name, url] of SOURCES) {
  const dest = path.join(RAW, name);
  if (existsSync(dest) && (await stat(dest)).size > 0 && !process.argv.includes("--force")) {
    console.log(`✓ ${name} (đã có)`);
    continue;
  }
  process.stdout.write(`↓ ${name} ... `);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(dest, buf);
  console.log(`${(buf.length / 1024 / 1024).toFixed(1)} MB`);
}

// Giải nén Unihan_Readings.txt (Windows 10+ có sẵn tar/bsdtar hỗ trợ zip)
if (!existsSync(path.join(RAW, "Unihan_Readings.txt"))) {
  execFileSync("tar", ["-xf", "Unihan.zip", "Unihan_Readings.txt"], { cwd: RAW, stdio: "inherit" });
  console.log("✓ Đã giải nén Unihan_Readings.txt");
}
console.log("Xong. Tiếp theo: npm run data:build");
