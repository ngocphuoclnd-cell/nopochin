// Gộp các nguồn mở thành dữ liệu JSON cho web.
// Chạy: npm run data:build  (cần chạy data:fetch trước)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { applyReadings, correctReading } from "./reviewed-readings.mjs";
import { loadSupplementalExamples } from "./advanced-examples.mjs";
import Bunzip from "seek-bzip";
import { pinyin } from "pinyin-pro";

const RAW = path.resolve("data-raw");
const OUT = path.resolve("public/data");
const SRC_DATA = path.resolve("src/data");
const LESSON_SIZE = 10;

const read = (f) => readFile(path.join(RAW, f), "utf8");
const readBz2 = async (f) => Bunzip.decode(await readFile(path.join(RAW, f))).toString("utf8");
const normPn = (s) => s.toLowerCase().replace(/u:/g, "v").replace(/ü/g, "v").replace(/\s+/g, " ").trim();
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

// ---------- 1. CVDICT ----------
// "中央黨校|中央党校[Zhong1 yang1 Dang3 xiao4]" -> "中央党校"; "您[nin2]" -> "您"; bỏ chú thích lượng từ & mảnh thừa CVDICT
function smartTruncate(str, max = 115) {
  let s = str.trim();
  if (s.length > max + 8) {
    let cut = s.slice(0, max);
    const sp = Math.max(cut.lastIndexOf("; "), cut.lastIndexOf(", "), cut.lastIndexOf(" "));
    if (sp > max * 0.6) cut = cut.slice(0, sp);
    s = cut.replace(/[,;:\s]+$/, "") + "…";
  }
  const opens = (s.match(/\(/g) || []).length;
  const closes = (s.match(/\)/g) || []).length;
  if (opens > closes) s += ")".repeat(opens - closes);
  else if (closes > opens && /^[^()]+\)\s+/.test(s)) s = s.replace(/^[^()]+\)\s+/, "");
  return s;
}

const cleanRef = (d, selfSimp = "") => {
  let s = d
    .replace(/([\p{Script=Han}A-Za-z0-9]+)\|([\p{Script=Han}A-Za-z0-9]+)(?:\[[^\]]*\])?/gu, "$2")
    .replace(/(\p{Script=Han}+)\[[^\]]*\]/gu, "$1")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\s*\{[^}]{1,30}\}\s*/g, " ")
    .replace(/\s*\((?:CL|LT|Lượng từ)\s*[:：][^)]*\)/gi, "")
    .replace(/\s*\((?:Lưu ý|Note)[^)]*\)/gi, "")
    .replace(/\s*\(?(?:cũng (?:đọc|phát âm)(?: là)?|tiếng Đài Loan (?:đọc|phát âm)(?: là)?|cách (?:đọc|phát âm) ở Đài Loan)\s*[:：]?[^);]*\)?/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[,;:\s]+|[,;:\s]+$/g, "")
    .trim();
  if (selfSimp) {
    s = s.replace(new RegExp(`\\s*\\(biến thể của\\s+${selfSimp.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}\\)\\s*`, "gi"), " ").trim();
  }
  if (/^[^()]+\)\s+\S/.test(s)) s = s.replace(/^[^()]+\)\s+/, "").trim();
  return s;
};
log("Đọc CVDICT…");
const cvLines = (await read("CVDICT.u8")).split(/\r?\n/);
/** key simp|pn -> defs[] ; simp -> entries */
const cvByKey = new Map();
const cvBySimp = new Map();
const dict = [];
const tradOnlyCandidates = new Set();
const simpChars = new Set();
const tradVotes = new Map();
for (const line of cvLines) {
  if (!line || line.startsWith("#")) continue;
  const m = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/);
  if (!m) continue;
  const [, trad, simp, pn, defsRaw] = m;
  const defs = defsRaw
    .split("/")
    .map((d) => d.trim())
    .filter((d) => d && !/^(CL|LT|Lượng từ)\s*[:：]/i.test(d))
    .map((d) => cleanRef(d, simp))
    .filter((d) => d && !/^(cũng (?:đọc|phát âm)|tiếng Đài Loan|cách (?:đọc|phát âm) ở Đài Loan)$/i.test(d));
  if (!defs.length) continue;
  const isProper = /^[A-Z]/.test(pn.trim());
  const key = `${simp}|${normPn(pn)}`;
  if (!cvByKey.has(key)) cvByKey.set(key, [...defs]);
  else if (!isProper) cvByKey.set(key, [...defs, ...cvByKey.get(key)]);
  else cvByKey.get(key).push(...defs);
  if (!cvBySimp.has(simp)) cvBySimp.set(simp, [{ trad, pn, defs }]);
  else if (!isProper) cvBySimp.get(simp).unshift({ trad, pn, defs });
  else cvBySimp.get(simp).push({ trad, pn, defs });
  for (const c of simp) simpChars.add(c);
  [...trad].forEach((c, i) => { if (c !== [...simp][i]) tradOnlyCandidates.add(c); });
  if (!isProper && ![...simp].some((c) => !/\p{Script=Han}/u.test(c))) {
    const sc = [...simp];
    const tc = [...trad];
    if (sc.length >= 2 && sc.length === tc.length) {
      for (let i = 0; i < sc.length; i++) {
        const sCh = sc[i];
        const tCh = tc[i];
        if (tCh.codePointAt(0) > 0x9fff) continue;
        if (!tradVotes.has(sCh)) tradVotes.set(sCh, new Map());
        const vm = tradVotes.get(sCh);
        vm.set(tCh, (vm.get(tCh) ?? 0) + 1);
      }
    }
  }
  if (!/[A-Za-z0-9]/.test(simp)) {
    let vi = defs.join(" / ");
    if (vi.length > 220) vi = smartTruncate(vi, 215);
    dict.push([simp, trad === simp ? "" : trad, pn, vi]);
  }
}
const tradOnly = new Set([...tradOnlyCandidates].filter((c) => !simpChars.has(c)));
log(`CVDICT: ${cvLines.length} dòng, ${dict.length} mục từ điển`);

// ---------- 2. Unihan Hán Việt ----------
log("Đọc Unihan…");
const hvMap = new Map();
const mandarin = new Map(); // cách đọc phổ biến nhất (kMandarin)
for (const line of (await read("Unihan_Readings.txt")).split(/\r?\n/)) {
  if (line.includes("\tkMandarin\t")) {
    const [cp, , val] = line.split("\t");
    mandarin.set(String.fromCodePoint(parseInt(cp.slice(2), 16)), val.split(" ")[0]);
    continue;
  }
  if (!line.includes("\tkVietnamese\t")) continue;
  const [cp, , val] = line.split("\t");
  const ch = String.fromCodePoint(parseInt(cp.slice(2), 16));
  hvMap.set(ch, val.split(" ")[0]);
}
log(`Hán Việt (Unihan): ${hvMap.size} chữ`);

// Thiều Chửu: ưu tiên hơn Unihan, kèm nghĩa ngắn của chữ
const tcMeaning = new Map();
let tcCount = 0;
for (const line of (await read("TudienThienChuu.tab")).split(/\r?\n/)) {
  const tab = line.indexOf("\t");
  if (tab < 0) continue;
  const keys = line.slice(0, tab).split(/\s+/).filter(Boolean);
  const body = line.slice(tab + 1);
  const [readingsRaw, ...rest] = body.split("<br>");
  const reading = readingsRaw.split("|")[0].trim().toLowerCase();
  if (!reading || reading.length > 12) continue;
  const first = (rest.find((r) => /^\s*1\./.test(r)) || rest[0] || "")
    .replace(/^\s*1\.\s*/, "")
    .replace(/<[^>]+>/g, "")
    .replace(/Ð/g, "Đ")
    .replace(/ð/g, "đ")
    .replace(/^\(\d+\s*n\)\s*/i, "")
    .split(/\.\s/)[0]
    .trim();
  for (const k of keys) {
    if ([...k].length !== 1) continue;
    hvMap.set(k, reading);
    if (first) tcMeaning.set(k, smartTruncate(first, 110));
    tcCount++;
  }
}
log(`Hán Việt (Thiều Chửu): ${tcCount} mục, tổng ${hvMap.size} chữ`);
// chữ đời sau hoặc Unihan đọc lệch âm — âm Hán Việt chuẩn thông dụng
const HV_OVERRIDE = {
  你: "nhĩ", 吧: "ba", 哪: "na", 胳: "các", 沉: "trầm", 尚: "thượng", 捕: "bổ", 摸: "mô", 扔: "nhưng", 搞: "cảo",
  她: "tha", 它: "tha", 爸: "bá", 妈: "ma", 吗: "ma", 呢: "ni", 喂: "uy", 咱: "ta", 俩: "lưỡng", 甚: "thậm",
  们: "môn", 呀: "nha", 嗯: "ân", 告: "cáo", 啤: "tỳ", 饮: "ẩm", 梯: "thê", 值: "trị", 既: "ký", 乒: "binh",
  乓: "bàng", 哎: "ai", 躲: "đóa", 挡: "đáng", 捡: "kiểm", 弯: "loan", 啦: "la", 嘿: "hắc", 尴: "câm", 储: "trữ",
  氧: "dưỡng", 棕: "tông", 碳: "thán",
  // Chuẩn hóa âm Hán Việt hiện đại phổ thông (thay cho cổ âm / âm biến thể xếp đầu trong Thiều Chửu)
  生: "sinh", 济: "tế", 传: "truyền", 号: "hiệu", 划: "hoạch", 强: "cường", 数: "số",
  正: "chính", 政: "chính", 差: "sai", 单: "đơn", 实: "thực", 住: "trú", 校: "hiệu", 技: "kỹ",
  乐: "lạc", 着: "trước", 钱: "tiền", 找: "trảo", 您: "nhẫm", 没: "một",
};
for (const [k, v] of Object.entries(HV_OVERRIDE)) hvMap.set(k, v);

// nghĩa gốc tiếng Việt bổ sung cho các chữ thường gặp mà Thiều Chửu không có mục riêng
const NV_EXTRA = {
  你: "bạn, anh, chị (đại từ ngôi thứ hai)",
  一: "một, thứ nhất, cùng một",
  她: "cô ấy, bà ấy, chị ấy",
  它: "nó (chỉ đồ vật, sự việc, con vật)",
  们: "chúng, các (hậu tố chỉ số nhiều)",
  爸: "bố, cha, ba",
  妈: "mẹ, má",
  妹: "em gái",
  吗: "không? (trợ từ nghi vấn cuối câu)",
  呢: "thế, nhỉ, còn… thì sao? (trợ từ ngữ khí)",
  吧: "nhé, nhỉ, đi thôi (trợ từ cuối câu)",
  哪: "nào, ở đâu",
  这: "này, đây",
  那: "kia, đó, ấy",
  啊: "a, à, nhé (thán từ / trợ từ ngữ khí)",
  喂: "a-lô; này; cho ăn",
  咱: "chúng ta, mình",
  俩: "hai người, cả hai",
  告: "báo cho biết, nói với, tố cáo",
  步: "bước chân, đi bộ, giai đoạn",
  啤: "bia (dùng trong 啤酒)",
  饮: "uống, đồ uống",
  梯: "thang, bậc thang, cầu thang",
  瓶: "chai, lọ, bình",
  部: "bộ, phần, bộ phận, đơn vị",
  研: "nghiên cứu, nghiền ngẫm",
  值: "giá trị, đáng giá, phiên trực",
  专: "chuyên môn, chuyên tâm, riêng biệt",
  嗯: "ừ, vâng (thán từ biểu thị đồng ý)",
  增: "tăng thêm, mở rộng",
  既: "đã… (dùng trong 既然, 既…又…)",
  扔: "ném, vứt, bỏ đi",
  污: "bẩn, ô nhiễm",
  胳: "cánh tay, nách (胳膊)",
  乒: "bóng bàn (乒乓)",
  乓: "bóng bàn (乒乓)",
  搞: "làm, thực hiện, xoay xở",
  哎: "ôi, ầy (thán từ ngạc nhiên hoặc tiếc nuối)",
  赏: "thưởng thức, khen thưởng, ban cho",
  躲: "tránh, né, trốn",
  摸: "sờ, chạm, lần mò",
  挡: "chắn, cản, che chắn",
  沉: "chìm, nặng, sâu lắng",
  捡: "nhặt, lượm, thu gom",
  慎: "thận trọng, cẩn thận",
  弯: "cong, uốn cong, khúc cua",
  郎: "chàng trai, lang quân",
  啦: "rồi đấy (trợ từ kết hợp 了 + 啊)",
  圈: "vòng tròn, khoanh vùng, giới",
  镇: "thị trấn; trấn tĩnh, trấn áp",
  尚: "vẫn còn, coi trọng, cao thượng",
  嘿: "này, hê (thán từ gọi hoặc đắc ý)",
  尴: "ngượng ngùng, khó xử (尴尬)",
  捕: "bắt giữ, săn bắt",
  储: "tích trữ, dự trữ, tiết kiệm",
  氧: "khí ô-xy",
  棕: "màu nâu, cây cọ",
  碳: "các-bon, than",
};

// ---------- 3. Make Me a Hanzi ----------
const mmah = new Map();
for (const line of (await read("makemeahanzi-dictionary.txt")).split(/\r?\n/)) {
  if (!line.trim()) continue;
  const o = JSON.parse(line);
  mmah.set(o.character, o);
}

// Chuẩn hóa âm Hán Việt phụ thuộc cách đọc Pinyin cho chữ đa âm phổ biến (长 trường/trưởng, 乐 nhạc/lạc, 行 hàng/hành, 重 trọng/trùng, 传 truyền/truyện)
const POLY_HV_BY_PY = {
  长: { zhang3: "trưởng", chang2: "trường" },
  乐: { yue4: "nhạc", le4: "lạc" },
  行: { hang2: "hàng", xing2: "hành" },
  重: { chong2: "trùng", zhong4: "trọng" },
  传: { zhuan4: "truyện", chuan2: "truyền" },
  校: { jiao4: "giáo", xiao4: "hiệu" },
};

const hanViet = (simp, trad, numericPy = "") => {
  const s = [...simp], t = [...(trad || simp)];
  const syls = numericPy.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const parts = s.map((c, i) => {
    const poly = POLY_HV_BY_PY[c];
    if (poly && syls[i] && poly[syls[i]]) return poly[syls[i]];
    return HV_OVERRIDE[c] || HV_OVERRIDE[t[i]] || hvMap.get(t[i]) || hvMap.get(c);
  });
  if (parts.some((p) => !p)) return undefined;
  return parts.join(" ");
};

// làm sạch nghĩa: đưa nghĩa "họ ...", tiếng lóng, "(hình thức kết hợp)" xuống sau, rút gọn thông minh không vỡ ngoặc
const cleanDefs = (defs, selfSimp = "") => {
  const out = [];
  const bound = [];
  const later = [];
  for (let d of defs) {
    d = cleanRef(d, selfSimp);
    if (!d || /^(biến thể|variant|xem |dùng trong |cũng (?:đọc|phát âm)|tiếng Đài Loan|cách (?:đọc|phát âm))/i.test(d)) continue;
    // Loại bỏ nghĩa tiếng lóng nhạy cảm / tục tĩu không phù hợp môi trường học tập
    if (/(?:gái|nam) mại dâm|tinh hoàn|dương vật|\(câu chửi\) chết tiệt|\(tiếng lóng\) đồng tính|\b(?:slang|tiếng lóng)\b.*(?:tình dục|mại dâm|đồng tính|bộ phận)/i.test(d)) continue;
    const isBound = /^\((?:hình thức|dạng|hình thái) (?:kết hợp|hạn chế)\)\s*/i.test(d);
    if (/^họ(\s|$|,|;)/i.test(d) || /^(tên riêng|tên cũ|tên khác|tên gọi tắt|viết tắt)/i.test(d) || /\((?:slang|tiếng lóng)\)/i.test(d)) {
      later.push(smartTruncate(d, 105));
    } else if (isBound) {
      bound.push(smartTruncate(d.replace(/^\((?:hình thức|dạng|hình thái) (?:kết hợp|hạn chế)\)\s*/i, ""), 105));
    } else {
      out.push(smartTruncate(d, 105));
    }
  }
  return [...new Set([...out, ...bound, ...later])];
};

// ---------- 4. HSK ----------
log("Đọc danh sách HSK…");
const VI_EXTRA = {
  纪录: ["kỷ lục", "biên bản, ghi chép", "phim tài liệu"],
  收看: ["đón xem, theo dõi (chương trình truyền hình)"],
  下功夫: ["bỏ công sức, dày công rèn luyện"],
  致力于: ["dốc sức vào, cống hiến cho"],
  审视: ["quan sát kỹ, xem xét thấu đáo"],
  不予: ["không cho phép, không chấp thuận"],
  做主: ["làm chủ, tự quyết định"],
  嫌弃: ["chê bai, ghét bỏ"],
  效仿: ["bắt chước, học theo, mô phỏng"],
  无可厚非: ["không đáng trách nặng, có thể thông cảm được"],
  纯朴: ["chất phác, mộc mạc, thuần phác"],
  抑扬顿挫: ["trầm bổng nhịp nhàng, lên bổng xuống trầm"],
  啰唆: ["dài dòng, lôi thôi, nói nhiều"],
  得意扬扬: ["đắc ý ra mặt, vênh váo tự đắc"],
  离谱儿: ["vô lý, quá đáng, lệch chuẩn"],
  做证: ["làm chứng, chứng thực"],
};
const VI_OVERRIDE = {
  项: ["hạng mục", "lượng từ cho công việc, dự án", "gáy"],
  粗: ["to, dày", "thô"], 期中: ["giữa kỳ"], 打印: ["in", "in ra"],
  遍: ["lần, lượt (từ đầu đến cuối)", "khắp"], 毛: ["lông", "tóc", "hào"],
  指: ["chỉ, trỏ", "ngón tay"], 闻: ["ngửi", "nghe"], 脱: ["cởi", "rụng"],
  题: ["câu hỏi, đề bài", "chủ đề"], 机关: ["bộ phận máy, cơ cấu", "cơ quan"],
  列: ["liệt kê", "sắp xếp", "hàng, dãy"],
  个人: ["cá nhân", "riêng tư"],
  一块儿: ["cùng nhau, một chỗ", "một miếng, một khối"],
  干: ["làm, làm việc, đảm nhiệm", "khô, sạch (gān)"],
  // Chuẩn hóa nghĩa tiếng Việt ngắn gọn, tự nhiên cho các từ nền tảng HSK 1 (thay cho chú thích từ điển thô hoặc nghĩa cổ)
  在: ["ở, đang ở (vị trí)", "đang (chỉ hành động đang diễn ra)"],
  的: ["của (trợ từ sở hữu, nối định ngữ)"],
  了: ["rồi, đã (trợ từ hoàn thành / đổi trạng thái)"],
  他: ["anh ấy, ông ấy"],
  她: ["cô ấy, chị ấy"],
  它: ["nó (chỉ vật, con vật, sự việc)"],
  这: ["này, đây"],
  那: ["kia, đó, ấy"],
  是: ["là", "đúng, phải, vâng"],
  有: ["có"],
  不: ["không, chẳng"],
  你: ["bạn, anh, chị"],
  好: ["tốt, khỏe, ngon, hay"],
  很: ["rất, lắm"],
  个: ["cái, chiếc, người (lượng từ thông dụng nhất)"],
  本: ["quyển, cuốn (lượng từ cho sách, vở)"],
  和: ["và, cùng với"],
  也: ["cũng"],
  上: ["trên, lên", "đi học, đi làm (上课, 上班)"],
  下: ["dưới, xuống", "tan học, tan làm (下课, 下班)"],
  吗: ["không? phải không? (trợ từ hỏi cuối câu)"],
  呢: ["còn… thì sao?; đang… đấy (trợ từ hỏi / ngữ khí)"],
  吧: ["nhé, đi thôi, chắc là (trợ từ gợi ý)"],
  时间: ["thời gian, thì giờ"],
  爸爸: ["bố, ba, cha"],
  妈妈: ["mẹ, má"],
  第: ["thứ… (chỉ số thứ tự: 第一 thứ nhất)"],
  有的: ["có một số, có người, có cái"],
  米饭: ["cơm, cơm trắng"],
  名字: ["tên, họ tên"],
  店: ["cửa hàng, tiệm, quán"],
  我: ["tôi, mình"],
  叫: ["gọi là, tên là", "gọi, kêu"],
  什么: ["gì, cái gì"],
  // Chuẩn hóa toàn diện HSK 1 & HSK 2 để không lấy nhầm nghĩa từ nguyên cổ / dịch máy ở vi[0]
  您: ["ngài, ông, bà (xưng hô kính trọng)"],
  对不起: ["xin lỗi"],
  不客气: ["không có gì, đừng khách sáo"],
  没关系: ["không sao, không sao đâu"],
  我们: ["chúng tôi, chúng ta"],
  你们: ["các bạn, các anh chị"],
  他们: ["họ, bọn họ (nam / chung)"],
  她们: ["họ, các cô ấy (nữ)"],
  同学: ["bạn học, bạn cùng lớp"],
  汉语: ["tiếng Trung, tiếng Hán"],
  中文: ["tiếng Trung, Trung văn"],
  零: ["số không (0)", "lẻ (trong số đếm)"],
  几: ["mấy, vài"],
  多少: ["bao nhiêu"],
  口: ["người (nhân khẩu trong gia đình)", "miệng"],
  年: ["năm"],
  月: ["tháng", "mặt trăng"],
  日: ["ngày", "mặt trời"],
  点: ["giờ (đồng hồ)", "chút, ít", "điểm; gọi món"],
  分: ["phút", "điểm số; xu", "chia, phân biệt"],
  回: ["về, quay về", "lần, hồi"],
  玩: ["chơi, đi chơi"],
  东西: ["đồ vật, đồ đạc, thứ"],
  里: ["trong, bên trong"],
  太: ["quá, lắm"],
  钱: ["tiền"],
  块: ["đồng, tệ (tiền)", "miếng, cục, mảnh"],
  哪: ["nào (ở đâu, cái nào)"],
  先生: ["ông, ngài, tiên sinh", "chồng"],
  热: ["nóng", "hâm nóng"],
  喂: ["a-lô (nghe điện thoại)", "này!"],
  好玩儿: ["vui, thú vị, hay"],
  想: ["muốn", "nhớ", "nghĩ, suy nghĩ"],
  找: ["tìm, tìm kiếm", "thối lại (tiền)"],
  告诉: ["nói với, bảo, cho biết"],
  下面: ["bên dưới, phía dưới", "tiếp theo, sau đây"],
  妻子: ["vợ"],
  跟: ["cùng, với", "đi theo"],
  别: ["đừng, chớ", "khác"],
  次: ["lần"],
  不错: ["khá tốt, không tệ, tuyệt", "đúng"],
  面: ["mì, mì sợi", "mặt, phía, bề mặt"],
  离: ["cách (khoảng cách, thời gian)", "rời khỏi"],
  意思: ["ý nghĩa, ý", "thú vị"],
  酒店: ["khách sạn, nhà hàng lớn"],
  本子: ["vở, cuốn sổ"],
  机场: ["sân bay, phi trường"],
  绿茶: ["trà xanh"],
  帅: ["đẹp trai, bảnh bao", "tổng tư lệnh, chủ soái"],
  // Pillar 5 v3.5: chuẩn hóa nghĩa chính vi[0] & loại bỏ tiếng lóng nhạy cảm
  应: ["nên, cần phải, phải", "đáp lại, đồng ý"],
  牌: ["tấm biển, biển hiệu, nhãn hiệu", "lá bài, quân cờ"],
  鲜: ["tươi, tươi mới", "ngon, đậm đà"],
  鸡: ["gà, gia cầm"],
  老: ["già, lớn tuổi", "lâu năm, có kinh nghiệm", "luôn luôn (văn nói)"],
  得: ["được (trợ từ bổ ngữ kết quả/mức độ)", "phải, cần phải (děi)", "nhận được, đạt được (dé)"],
  以为: ["tưởng rằng, cho rằng (thường trái với thực tế)"],
  整: ["toàn bộ, cả, nguyên", "ngăn nắp, chỉnh tề; sửa chữa"],
  厉害: ["lợi hại, giỏi giang, xuất sắc", "dữ dội, nghiêm trọng"],
  上课: ["lên lớp, vào tiết học", "đi học (vào giờ học)"],
  上学: ["đi học, đến trường", "theo học (cấp học)"],
  与: ["cùng với, và (văn viết)", "giao lưu, cho"],
  而: ["mà, còn, nhưng (liên từ đối chiếu / nối tiếp)", "và"],
  小姐: ["cô, tiểu thư, chị (xưng hô lịch sự)"],
  鸭子: ["con vịt"],
  同志: ["đồng chí, bạn cùng chí hướng"],
  烟花: ["pháo hoa"],
  卵: ["trứng, noãn (trứng động vật)"],
  师父: ["sư phụ, thầy (cách gọi tôn kính thầy dạy nghề hoặc tu sĩ)"],
};
// Ghi đè Pinyin hiển thị chuẩn thanh nhẹ / cuốn lưỡi / tách khoảng trắng cho từ vựng cốt lõi
const DISPLAY_PY_OVERRIDE = {
  东西: "dōng xi",
  没关系: "méi guān xi",
  不客气: "bú kè qi",
  对不起: "duì bu qǐ",
  先生: "xiān sheng",
  告诉: "gào su",
  妻子: "qī zi",
  意思: "yì si",
  名字: "míng zi",
  好玩儿: "hǎo wánr",
  一点儿: "yì diǎnr",
  有点儿: "yǒu diǎnr",
  面条儿: "miàn tiáor",
  小孩儿: "xiǎo háir",
  一会儿: "yí huìr",
  哪儿: "nǎr",
  这儿: "zhèr",
  那儿: "nàr",
  电动车: "diàn dòng chē",
  没法儿: "méi fǎr",
  小偷儿: "xiǎo tōur",
  致力于: "zhì lì yú",
  不予: "bù yǔ",
};
// Ghi đè chữ Phồn thể chuẩn thông dụng Đài Loan/Hồng Kông (tránh dị thể cổ trong CC-CEDICT như 旹, 乹)
const TRAD_CHAR_OVERRIDE = {
  时: "時", 从: "從", 里: "裡", 后: "後", 干: "乾", 发: "發", 面: "面",
  台: "臺", 为: "為", 云: "雲", 余: "餘", 准: "準", 脏: "髒", 钟: "鐘",
  致: "致", 布: "布", 丑: "醜", 划: "劃", 获: "獲", 困: "困", 曲: "曲",
  松: "鬆", 表: "錶", 冲: "衝", 板: "板", 须: "須", 复: "複", 历: "歷",
  谷: "穀", 克: "克", 米: "米", 注: "註", 祝: "祝", 制: "製", 系: "係",
  只: "只", 卷: "捲",
};
const TRAD_WORD_OVERRIDE = {
  时: "時", 时间: "時間", 时候: "時候", 小时: "小時", 平时: "平時", 有时: "有時",
  从: "從", 从来: "從來", 从此: "從此", 从事: "從事", 自从: "自從",
  里: "裡", 里面: "裡面", 这里: "這裡", 那里: "那裡", 哪里: "哪裡", 家里: "家裡",
  公里: "公里", 英里: "英里", 邻里: "鄰里",
  后: "後", 以后: "以後", 后来: "後來", 然后: "然後", 后面: "後面", 最后: "最後", 皇后: "皇后",
  头发: "頭髮", 理发: "理髮", 发现: "發現", 发展: "發展", 出发: "出發", 发财: "發財",
  干净: "乾淨", 饼干: "餅乾", 干脆: "乾脆", 干部: "幹部", 干活: "幹活", 干杯: "乾杯",
  干干净净: "乾乾淨淨", 干: "幹",
  方便面: "方便麵", 牛肉面: "牛肉麵", 吃面: "吃麵", 一碗面: "一碗麵", 面条: "麵條", 面条儿: "麵條兒", 面包: "麵包",
  下面: "下面", 上面: "上面", 前面: "前面", 外面: "外面", 面: "麵",
  台风: "颱風", 台湾: "台灣", 舞台: "舞臺", 一台: "一台", 柜台: "櫃檯",
  关系: "關係", 联系: "聯繫", 系鞋带: "繫鞋帶",
  一只: "一隻", 两只: "兩隻", 几只: "幾隻", 三只: "三隻", 只有: "只有", 只是: "只是",
  心脏: "心臟", 肝脏: "肝臟", 肾脏: "腎臟", 内脏: "內臟", 脏: "髒",
  分钟: "分鐘", 点钟: "點鐘", 闹钟: "鬧鐘", 钟表: "鐘錶",
  手表: "手錶", 表现: "表現", 表达: "表達", 表示: "表示",
  准备: "準備", 标准: "標準", 批准: "批准",
  困难: "困難", 困: "睏",
  轻松: "輕鬆", 松树: "松樹",
  丑陋: "醜陋", 小丑: "小丑",
  历史: "歷史", 日历: "日曆", 经历: "經歷",
  公布: "公佈", 宣布: "宣布", 布料: "布料",
  复制: "複製", 复杂: "複雜", 复习: "複習", 重复: "重複", 恢复: "恢復",
  多余: "多餘", 其余: "其餘",
  乌云: "烏雲", 白云: "白雲", 云: "雲",
  注意: "注意", 注解: "註解", 备注: "備註",
  制作: "製作", 制造: "製造", 制度: "制度",
  细致: "細緻", 一致: "一致", 导致: "導致",
  胡须: "鬍鬚", 必须: "必須",
  山谷: "山谷", 谷子: "穀子",
  计划: "計劃", 划船: "划船",
  收获: "收穫", 获得: "獲得",
  歌曲: "歌曲", 弯曲: "彎曲",
  冲击: "衝擊", 冲洗: "沖洗", 冲泡: "沖泡", 冲茶: "沖茶", 冲水: "沖水", 冲淡: "沖淡", 冲凉: "沖涼",
};
// Các từ đa âm trong danh sách HSK gốc bị xếp thứ tự chữ cái vào nghĩa cổ/hiếm -> khóa đúng cách đọc chuẩn HSK
const WORD_PY_OVERRIDE = {
  便宜: "pián yi",
  脏: "zāng",
  结果: "jié guǒ",
  重点: "zhòng diǎn",
  弹: "tán",
  教学: "jiào xué",
  大夫: "dài fu",
  看好: "kàn hǎo",
  漂: "piāo",
  结实: "jiē shi",
  空地: "kòng dì",
  好学: "hào xué",
  佛: "fó",
  幢: "zhuàng",
  哄: "hǒng",
  拧: "nǐng",
  裁缝: "cái feng",
  下调: "xià tiáo",
  追: "zhuī",
  粥: "zhōu",
  足: "zú",
};
const hsk = JSON.parse(await read("hsk-complete.json"));
const levelOf = (arr, prefix) => {
  const l = arr.find((x) => x.startsWith(prefix + "-"));
  return l ? Number(l.split("-")[1]) : undefined;
};
// Chọn chữ Phồn thể chuẩn bằng đa số phiếu từ kho từ ghép CVDICT (loại bỏ hoàn toàn dị thể cổ như 年→秊, 是→昰, 期→朞, 了→瞭, 你→妳, 以→㕥)
const bestTradChar = (sCh) => {
  if (!sCh || !/\p{Script=Han}/u.test(sCh)) return sCh;
  if (TRAD_CHAR_OVERRIDE[sCh]) return TRAD_CHAR_OVERRIDE[sCh];
  const vm = tradVotes.get(sCh);
  if (vm && vm.size > 0) {
    let bestT = sCh;
    let bestCount = -1;
    for (const [tCh, count] of vm.entries()) {
      if (count > bestCount || (count === bestCount && tCh === sCh)) {
        bestT = tCh;
        bestCount = count;
      }
    }
    return bestT;
  }
  const es = cvBySimp.get(sCh) ?? [];
  if (es.some((e) => !/^[A-Z]/.test(e.pn) && e.trad === sCh)) return sCh;
  const fallback = es.find((e) => !/^[A-Z]/.test(e.pn) && [...e.trad].length === 1 && e.trad.codePointAt(0) <= 0x9fff);
  return fallback?.trad ?? sCh;
};
const sanitizeTradWord = (simp, rawTrad) => {
  if ([...simp].length === 1) return bestTradChar(simp);
  if (!rawTrad || rawTrad === simp) return simp;
  const sc = [...simp];
  const tc = [...rawTrad];
  if (sc.length !== tc.length) return rawTrad;
  return sc
    .map((sCh, i) => {
      const tCh = tc[i];
      if (tCh === sCh) return sCh;
      if (tCh.codePointAt(0) <= 0x9fff && (tradVotes.get(sCh)?.get(tCh) ?? 0) >= 2) return tCh;
      return bestTradChar(sCh);
    })
    .join("");
};

const words = [];
for (const w of hsk) {
  const lv = levelOf(w.level, "newest") ?? undefined;
  if (!lv) continue;
  // chọn cách đọc có trong CVDICT (ưu tiên form đầu)
  // giữ cách đọc đầu tiên của danh sách HSK; chỉ đổi nếu nó không có nghĩa thật (vd 个 gě chỉ "dùng trong…")
  const defsOf = (f) => cleanDefs(cvByKey.get(`${w.simplified}|${normPn(f.transcriptions.numeric)}`) ?? [], w.simplified);
  // ưu tiên cách đọc viết thường (tránh dạng họ/tên riêng như "Yě", "Chē")
  const lowerForms = w.forms.filter((f) => !/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(f.transcriptions.pinyin));
  let form = lowerForms[0] ?? w.forms[0];
  if (WORD_PY_OVERRIDE[w.simplified]) {
    const wanted = WORD_PY_OVERRIDE[w.simplified].toLowerCase();
    const hit = w.forms.find((f) => f.transcriptions.pinyin.toLowerCase() === wanted);
    if (hit) form = hit;
  } else if ([...w.simplified].length === 1 && lowerForms.length > 1 && mandarin.has(w.simplified)) {
    const PY_OVERRIDE = { 长: "cháng", 教: "jiāo", 得: "de", 行: "xíng", 还: "hái", 都: "dōu", 便: "biàn", 种: "zhǒng", 重: "zhòng", 觉: "jué" };
    const common = PY_OVERRIDE[w.simplified] ?? mandarin.get(w.simplified);
    form = lowerForms.find((f) => f.transcriptions.pinyin === common) ?? form;
  }
  if (!defsOf(form).length) {
    let bestScore = -1;
    for (const f of w.forms) {
      const score = defsOf(f).length + (/^[A-Z]/.test(f.transcriptions.numeric) ? -3 : 0);
      if (score > bestScore) { bestScore = score; form = f; }
    }
  }
  const pnN = normPn(form.transcriptions.numeric);
  let vi = VI_OVERRIDE[w.simplified] ?? cvByKey.get(`${w.simplified}|${pnN}`);
  if (!vi) { const e = cvBySimp.get(w.simplified); vi = e ? e[0].defs : []; }
  vi = VI_OVERRIDE[w.simplified] ? [...VI_OVERRIDE[w.simplified]] : cleanDefs(vi, w.simplified).slice(0, 5);
  if (!vi.length && VI_EXTRA[w.simplified]) {
    vi = VI_EXTRA[w.simplified];
  }
  if (!vi.length && w.simplified.length > 1 && w.simplified.endsWith("儿")) {
    const base = w.simplified.slice(0, -1);
    const baseEntries = cvBySimp.get(base);
    vi = cleanDefs(baseEntries ? baseEntries.flatMap((x) => x.defs) : [], base).slice(0, 5);
    if (!vi.length && VI_EXTRA[base]) vi = VI_EXTRA[base];
  }
  const cleanPinyin = DISPLAY_PY_OVERRIDE[w.simplified] ?? form.transcriptions.pinyin
    .replace(/r5\b/g, "r")
    .replace(/˙/g, "")
    .replace(/u:e/g, "üe")
    .replace(/u:ē/g, "üē")
    .replace(/u:é/g, "üé")
    .replace(/u:ě/g, "üě")
    .replace(/u:è/g, "üè")
    .replace(/u:/g, "ü");
  const rawTrad = TRAD_WORD_OVERRIDE[w.simplified] ?? sanitizeTradWord(w.simplified, form.traditional);
  const fixedTrad = rawTrad === "旹" ? "時" : rawTrad;
  const trad = fixedTrad !== w.simplified ? fixedTrad : undefined;
  words.push({
    hz: w.simplified,
    tr: trad,
    py: cleanPinyin,
    pn: form.transcriptions.numeric,
    hv: hanViet(w.simplified, fixedTrad, form.transcriptions.numeric),
    vi,
    en: form.meanings.slice(0, 4),
    pos: w.pos?.length ? w.pos : ["不客气", "对不起", "没关系"].includes(w.simplified) ? ["l"] : undefined,
    cl: form.classifiers?.length ? form.classifiers : undefined,
    lv,
    old: levelOf(w.level, "old"),
    fq: w.frequency,
  });
}
log(`HSK 3.0: ${words.length} từ`);

// chuẩn hóa thanh nhẹ cho từ lặp AA (động từ lặp 看看, 试试; xưng hô/lễ phép 妈妈, 谢谢…)
const TONE_STRIP = { ā: "a", á: "a", ǎ: "a", à: "a", ē: "e", é: "e", ě: "e", è: "e", ī: "i", í: "i", ǐ: "i", ì: "i", ō: "o", ó: "o", ǒ: "o", ò: "o", ū: "u", ú: "u", ǔ: "u", ù: "u", ǖ: "ü", ǘ: "ü", ǚ: "ü", ǜ: "ü" };
const stripTone = (s) => [...s].map((c) => TONE_STRIP[c] ?? c).join("");
const AA_KEEP_TONE = new Set([
  "天天", "年年", "日日", "月月", "夜夜", "人人", "家家", "户户", "处处", "事事",
  "时时", "刻刻", "步步", "次次", "层层", "代代", "句句", "字字", "声声", "点点",
  "常常", "往往", "渐渐", "慢慢", "好好", "大大", "小小", "高高", "远远", "早早",
  "明明", "偏偏", "恰恰", "仅仅", "纷纷", "默默", "悄悄", "暗暗", "深深", "紧紧",
]);
const aaNeutralSet = new Set();
const verbChars = new Set();
for (const w of words) {
  if ([...w.hz].length === 1 && w.pos?.some((p) => p.startsWith("v"))) verbChars.add(w.hz);
  if ([...w.hz].length === 2 && w.hz[0] === w.hz[1] && /5$/.test(w.pn.trim())) aaNeutralSet.add(w.hz);
}
for (const [simp, es] of cvBySimp) {
  if ([...simp].length === 2 && simp[0] === simp[1] && es.some((e) => /5$/.test(e.pn.trim()))) aaNeutralSet.add(simp);
}
const isNeutralAA = (aa) => !AA_KEEP_TONE.has(aa) && (aaNeutralSet.has(aa) || verbChars.has(aa[0]));
const NEUTRAL_SECOND_WORDS = new Set([
  "东西", "先生", "朋友", "认识", "知道", "告诉", "意思", "喜欢", "漂亮", "衣服", "便宜",
  "故事", "事情", "时候", "地方", "名字", "妻子", "桌子", "椅子", "杯子", "孩子", "儿子",
  "包子", "饺子", "裤子", "本子", "早上", "晚上", "客气", "关系",
]);
const ERHUA_BASES = new Set(["一点", "有点", "一会", "好玩", "面条", "小孩", "哪", "这", "那", "聊天", "一块", "门", "花"]);
const ZHI3_NEXT = new Set(["知", "穿", "有", "是", "要", "好", "能", "看", "吃", "喝", "想", "学", "说", "做", "买", "去", "来", "用", "在", "会", "喜欢"]);

function pinyinZh(text, target, at) {
  const chars = [...text];
  const pys = pinyin(text, { type: "array", nonZh: "consecutive" });
  const reading = target?.py.toLowerCase().split(" ");
  const hanPi = [];
  let pi = 0;
  for (let i = 0; i < chars.length; i++) {
    if (/\p{Script=Han}/u.test(chars[i])) hanPi[i] = pi++;
    else {
      hanPi[i] = -1;
      if (i === 0 || /\p{Script=Han}/u.test(chars[i - 1])) pi++;
    }
  }
  for (let i = 0; i < chars.length; i++) {
    const pIdx = hanPi[i];
    if (pIdx < 0) continue;
    const ch = chars[i];
    const prev = chars[i - 1] ?? "";
    const next = chars[i + 1] ?? "";
    // 睡...觉 -> jiào
    if (ch === "觉" && /睡[^，。！？]{0,6}$/.test(chars.slice(0, i).join(""))) pys[pIdx] = "jiào";
    // phó từ 只 -> zhǐ
    if (ch === "只" && ZHI3_NEXT.has(next)) pys[pIdx] = "zhǐ";
    // trợ từ kết cấu 地 / 得 -> de; trợ động từ 得 -> děi
    if (ch === "地" && prev && /\p{Script=Han}/u.test(prev) && next && /\p{Script=Han}/u.test(next) && !["方", "铁", "图", "球", "面", "板", "址", "位", "区"].includes(next)) {
      pys[pIdx] = "de";
    }
    if (ch === "得") {
      if (["你", "我", "他", "她", "们", "还", "也", "就", "真"].includes(prev) && ["在", "去", "先", "把", "跟", "向", "给", "多", "快", "早"].includes(next)) {
        pys[pIdx] = "děi";
      } else if (prev && /\p{Script=Han}/u.test(prev) && !["获", "取", "赢", "所", "难", "不"].includes(prev)) {
        pys[pIdx] = "de";
      }
    }
    // chữ số 一 nói độc lập (vd 零在一前面) giữ nguyên yī
    if (ch === "一" && prev === "在" && ["前", "后"].includes(next)) pys[pIdx] = "yī";
    // từ láy AA thanh nhẹ
    if (i >= 1 && ch === prev && chars[i - 2] !== ch && next !== ch && isNeutralAA(prev + ch)) {
      pys[pIdx] = stripTone(pys[pIdx]);
    }
    // từ ghép 2 âm tiết có âm sau thanh nhẹ (东西, 早上, 包子, 没关系, 不客气...)
    if (i >= 1 && NEUTRAL_SECOND_WORDS.has(prev + ch)) {
      pys[pIdx] = stripTone(pys[pIdx]);
    }
    // 对不起 -> duì bu qǐ; 一下子 -> yí xià zi
    if (ch === "不" && prev === "对" && next === "起") pys[pIdx] = "bu";
    if (ch === "子" && chars[i - 2] === "一" && prev === "下") pys[pIdx] = "zi";
    // Dùng cách đọc của mục từ cho vị trí đã duyệt, giữ biến điệu và âm cuốn lưỡi trong câu.
    if (reading && reading.length === target.hz.length && i >= at && i < at + reading.length &&
        !["不", "一", "儿"].includes(ch)) pys[pIdx] = reading[i - at];
    // cuốn lưỡi 儿 -> gộp r vào âm tiết trước
    if (ch === "儿" && i >= 1 && hanPi[i - 1] >= 0) {
      const twoBack = (chars[i - 2] ?? "") + prev;
      if (ERHUA_BASES.has(twoBack) || ERHUA_BASES.has(prev)) {
        pys[hanPi[i - 1]] = pys[hanPi[i - 1]].replace(/r$/, "") + "r";
        pys[pIdx] = "";
      }
    }
  }
  return pys.filter(Boolean).join(" ");
}

// ---------- 5. Tatoeba câu ví dụ ----------
log("Đọc Tatoeba…");
const parseSent = (txt) => {
  const m = new Map();
  for (const line of txt.split(/\r?\n/)) {
    const [id, , text] = line.split("\t");
    if (text) m.set(id, text);
  }
  return m;
};
const cmn = parseSent(await readBz2("cmn_sentences.tsv.bz2"));
const vie = parseSent(await readBz2("vie_sentences.tsv.bz2"));
const engLinks = new Map();
for (const line of (await readBz2("cmn-eng_links.tsv.bz2")).split(/\r?\n/)) {
  const [a, b] = line.split("\t");
  if (a && b && !engLinks.has(a)) engLinks.set(a, b);
}
const neededEng = new Set(engLinks.values());
const eng = new Map();
for (const line of (await readBz2("eng_sentences.tsv.bz2")).split(/\r?\n/)) {
  const i = line.indexOf("\t");
  const id = line.slice(0, i);
  if (neededEng.has(id)) eng.set(id, line.slice(line.indexOf("\t", i + 1) + 1));
}
const vieLinks = new Map();
for (const line of (await readBz2("cmn-vie_links.tsv.bz2")).split(/\r?\n/)) {
  const [a, b] = line.split("\t");
  if (a && b && vie.has(b) && !vieLinks.has(a)) vieLinks.set(a, vie.get(b));
}
log(`Tatoeba: ${cmn.size} câu cmn, ${vieLinks.size} cặp Việt, ${eng.size} câu Anh`);

// độ khó của chữ & từ ghép = cấp HSK thấp nhất để câu ví dụ HSK 1 không lẫn từ ghép HSK 5 (như 不见得)
const charLevel = new Map();
const wordLevel = new Map();
for (const w of words) {
  wordLevel.set(w.hz, Math.min(wordLevel.get(w.hz) ?? 99, w.lv));
  for (const c of w.hz) charLevel.set(c, Math.min(charLevel.get(c) ?? 99, w.lv));
}
const hskWordSet = new Set(words.map((w) => w.hz));
function segmentSentence(text) {
  const chars = [...text.replace(/[，。！？、：；“”‘’（）《》,.!?\s]/g, "")];
  if (!chars.length || chars.some((c) => !/\p{Script=Han}/u.test(c))) return null;
  const n = chars.length, cost = new Array(n + 1).fill(Infinity), back = new Array(n + 1).fill(0);
  cost[0] = 0;
  for (let j = 1; j <= n; j++) for (let len = 1; len <= Math.min(4, j); len++) {
    const w = chars.slice(j - len, j).join("");
    const c = len === 1 ? 1 : hskWordSet.has(w) ? 1 : cvBySimp.has(w) ? 1.5 : Infinity;
    if (cost[j - len] + c < cost[j]) { cost[j] = cost[j - len] + c; back[j] = len; }
  }
  const out = [];
  for (let j = n; j > 0; j -= back[j]) out.unshift(chars.slice(j - back[j], j).join(""));
  return out;
}

const exVi = JSON.parse(await readFile(path.resolve("content/example-vi.json"), "utf8"));
let customEx = {};
try {
  customEx = JSON.parse(await readFile(path.resolve("content/custom-examples.json"), "utf8"));
} catch {
  customEx = {};
}

const sentences = [];
const charIndex = new Map();
for (const [id, zh] of cmn) {
  const chars = [...zh];
  const hanCount = chars.filter((c) => /\p{Script=Han}/u.test(c)).length;
  const vi = vieLinks.get(id);
  const hasViTrans = !!(vi || exVi[zh]);
  // Nới trần lên 30 chữ cho các câu đã có bản dịch tiếng Việt chuẩn để nâng độ phủ ví dụ HSK 5–9
  if (hanCount < 4 || hanCount > (hasViTrans ? 30 : 20)) continue;
  if (chars.some((c) => tradOnly.has(c))) continue;
  if (/[A-Za-z0-9]/.test(zh)) continue;
  const en = eng.get(engLinks.get(id));
  if (!vi && !en) continue;
  let diff = 0;
  const segs = segmentSentence(zh);
  if (segs) {
    for (const tk of segs) {
      const lvTk = wordLevel.get(tk) ?? (tk.length > 1 ? Math.max(3, ...[...tk].map((c) => charLevel.get(c) ?? 9)) : (charLevel.get(tk) ?? 9));
      diff = Math.max(diff, lvTk);
    }
  } else {
    for (const c of chars) if (/\p{Script=Han}/u.test(c)) diff = Math.max(diff, charLevel.get(c) ?? 9);
  }
  const s = { zh, vi, en, diff, len: hanCount, segs };
  const idx = sentences.push(s) - 1;
  for (const c of new Set(chars)) {
    if (!charIndex.has(c)) charIndex.set(c, []);
    charIndex.get(c).push(idx);
  }
}
log(`Câu ví dụ hợp lệ: ${sentences.length}`);

// Câu ví dụ siêu chuẩn theo đúng nghĩa giao tiếp cốt lõi cho Bài 1–10 HSK 1 và các từ dễ ghép sai chuỗi con
const BEGINNER_EX_OVERRIDE = {
  // Trọn bộ 10 từ HSK 1 · Bài 01 (Chào hỏi & Lịch sự) — 100% dùng từ vựng ngay trong Bài 01 để người mới không gặp chữ lạ
  我: [{ zh: "你好，我很好，谢谢！", vi: "Xin chào, tôi rất khỏe, cảm ơn!" }],
  你: [{ zh: "你好，谢谢你！", vi: "Xin chào, cảm ơn bạn!" }],
  您: [{ zh: "您好，谢谢您，再见！", vi: "Xin chào ngài, cảm ơn ngài, tạm biệt!" }],
  好: [{ zh: "你好！您好！", vi: "Xin chào bạn! Xin chào ngài!" }],
  谢谢: [{ zh: "你好，谢谢你！", vi: "Xin chào, cảm ơn bạn!" }],
  不客气: [{ zh: "谢谢你！— 不客气。", vi: "Cảm ơn bạn! — Không có gì đâu." }],
  对不起: [{ zh: "对不起！— 没关系。", vi: "Xin lỗi nhé! — Không sao đâu." }],
  没关系: [{ zh: "对不起，没关系！", vi: "Xin lỗi nhé, không sao đâu!" }],
  请: [{ zh: "您好，请！谢谢您。", vi: "Xin chào ngài, xin mời! Cảm ơn ngài." }],
  再见: [{ zh: "谢谢你，再见！", vi: "Cảm ơn bạn, tạm biệt nhé!" }],
  // Các từ nền tảng HSK 1 Bài 2–29
  的: [{ zh: "他是我的老师。", vi: "Thầy ấy là giáo viên của tôi." }],
  了: [{ zh: "我吃了早饭。", vi: "Tôi đã ăn sáng rồi." }],
  是: [{ zh: "她是中国人。", vi: "Cô ấy là người Trung Quốc." }],
  在: [{ zh: "爸爸在家喝茶。", vi: "Bố đang ở nhà uống trà." }],
  不: [{ zh: "我不喝茶，我喝水。", vi: "Tôi không uống trà, tôi uống nước." }],
  有: [{ zh: "我有两个好朋友。", vi: "Tôi có hai người bạn tốt." }],
  他: [{ zh: "他是我的同学。", vi: "Cậu ấy là bạn cùng lớp của tôi." }],
  她: [{ zh: "她是我的汉语老师。", vi: "Cô ấy là giáo viên tiếng Trung của tôi." }],
  这: [{ zh: "这是我的书。", vi: "Đây là sách của tôi." }],
  二: [{ zh: "一加一等于二。", vi: "Một cộng một bằng hai." }],
  三: [{ zh: "我家有三口人。", vi: "Nhà tôi có ba người." }],
  四: [{ zh: "一年有四个季节，十二个月。", vi: "Một năm có bốn mùa, mười hai tháng." }],
  口: [{ zh: "你家有几口人？", vi: "Nhà bạn có mấy người?" }],
  家: [{ zh: "我家在北京，欢迎你来我家。", vi: "Nhà tôi ở Bắc Kinh, chào mừng bạn đến nhà tôi." }],
  姐姐: [{ zh: "我姐姐在大学学习中文。", vi: "Chị gái tôi học tiếng Trung ở trường đại học." }],
  点: [{ zh: "现在早上八点十分。", vi: "Bây giờ là tám giờ mười phút sáng." }],
  分: [{ zh: "我们八点三十分上课。", vi: "Chúng tôi vào học lúc tám giờ ba mươi phút." }],
  来: [{ zh: "欢迎你来中国学习！", vi: "Chào mừng bạn đến Trung Quốc học tập!" }],
  回: [{ zh: "我下午五点回家。", vi: "Chiều năm giờ tôi về nhà." }],
  认识: [{ zh: "认识你我很高兴！", vi: "Rất vui được làm quen với bạn!" }],
  喂: [{ zh: "喂，请问王老师在家吗？", vi: "A-lô, xin hỏi thầy Vương có ở nhà không ạ?" }],
  那里: [{ zh: "我的学校就在那里。", vi: "Trường học của tôi ở ngay đằng kia." }],
  下课: [{ zh: "我们上午十一点半下课。", vi: "Chúng tôi tan học lúc mười một giờ rưỡi trưa." }],
  东西: [{ zh: "我去商店买一点儿东西。", vi: "Tôi đi cửa hàng mua một ít đồ." }],
  玩: [{ zh: "周末我们去公园玩吧。", vi: "Cuối tuần chúng mình đi công viên chơi nhé." }],
  // HSK 2–6: tránh ghép nhầm chuỗi con, xưng hô thô hoặc từ Đài Loan hiếm
  告诉: [{ zh: "请把你的电话号码告诉我。", vi: "Xin hãy cho tôi biết số điện thoại của bạn." }],
  地: [{ zh: "孩子们高兴地唱起歌来。", vi: "Các em nhỏ vui vẻ cất tiếng hát." }],
  但是: [{ zh: "这道菜很辣，但是非常好吃。", vi: "Món này rất cay, nhưng vô cùng ngon." }],
  下来: [{ zh: "楼上太热了，快下来喝杯水吧。", vi: "Trên lầu nóng quá, mau xuống đây uống cốc nước đi." }],
  有时: [{ zh: "周末我有时在家看书，有时去运动。", vi: "Cuối tuần tôi đôi khi ở nhà đọc sách, đôi khi đi tập thể thao." }],
  上去: [{ zh: "电梯来了，我们一起上去吧。", vi: "Thang máy đến rồi, chúng ta cùng đi lên nhé." }],
  上来: [{ zh: "我在三楼等你，快上来吧。", vi: "Mình đợi bạn ở tầng ba, mau đi lên nhé." }],
  过去: [{ zh: "三年很快过去了。", vi: "Ba năm nhanh chóng trôi qua rồi." }],
  既然: [{ zh: "既然你已经准备好了，我们就出发吧。", vi: "Đã sẵn sàng rồi thì chúng ta xuất phát thôi." }],
  乒乓球: [{ zh: "很多中国学生喜欢打乒乓球。", vi: "Rất nhiều học sinh Trung Quốc thích chơi bóng bàn." }],
  热门: [{ zh: "人工智能是现在最热门的专业之一。", vi: "Trí tuệ nhân tạo là một trong những ngành học được quan tâm nhất hiện nay." }],
  绝对: [{ zh: "只要坚持练习，你绝对能学好汉语。", vi: "Chỉ cần kiên trì luyện tập, bạn chắc chắn có thể học giỏi tiếng Trung." }],
  幻觉: [{ zh: "太累的时候，人有时会产生幻觉。", vi: "Khi quá mệt mỏi, con người đôi lúc sẽ sinh ra ảo giác." }],
  // Sửa câu ví dụ cắt giữa từ ghép / nhạy cảm / không tự nhiên (Pillar 5 v3.5)
  几: [{ zh: "你家有几口人？", vi: "Nhà bạn có mấy người?" }, { zh: "我想买几本书。", vi: "Tôi muốn mua vài quyển sách." }],
  面: [{ zh: "我今天中午吃了一碗面。", vi: "Trưa nay tôi đã ăn một bát mì." }, { zh: "桌子上面有一杯茶。", vi: "Trên mặt bàn có một cốc trà." }],
  抱: [{ zh: "妈妈轻轻地抱着小宝宝。", vi: "Mẹ nhẹ nhàng ôm bé con." }, { zh: "他很想抱一下好朋友。", vi: "Cậu ấy rất muốn ôm bạn thân một cái." }],
  困: [{ zh: "我昨天没睡好，今天很困。", vi: "Hôm qua tôi ngủ không ngon, hôm nay rất buồn ngủ." }],
  国: [{ zh: "每个国都有自己的文化和历史。", vi: "Mỗi quốc gia đều có văn hóa và lịch sử riêng." }],
  百: [{ zh: "这本书有一百五十页。", vi: "Quyển sách này có một trăm năm mươi trang." }],
  报: [{ zh: "爸爸每天早上都看报。", vi: "Bố tôi sáng nào cũng đọc báo." }, { zh: "请把最新情况报给我。", vi: "Xin hãy báo cho tôi biết tình hình mới nhất." }],
  文: [{ zh: "这篇文章写得非常好。", vi: "Bài văn này viết rất hay." }],
  鸡: [{ zh: "奶奶在院子里养了几只鸡。", vi: "Bà nội nuôi vài con gà ở trong sân." }],
  鸭子: [{ zh: "几只鸭子在河里游来游去。", vi: "Mấy con vịt đang bơi lội tung tăng dưới sông." }],
  没法儿: [{ zh: "路上太堵了，我也没法儿准时到。", vi: "Đường tắc quá, tôi cũng chẳng có cách nào đến đúng giờ." }],
  小偷儿: [{ zh: "人多的时候要注意防小偷儿。", vi: "Chỗ đông người cần chú ý đề phòng kẻ trộm." }],
  // Tinh lọc câu ví dụ HSK 2: thay thế câu vượt cấp (bóng đá/thuật ngữ/tiếng lóng Đài Loan) bằng câu giao tiếp thuần HSK 1–2
  手: [{ zh: "吃饭前要洗手。", vi: "Trước khi ăn cơm phải rửa tay." }, { zh: "他的手里拿着一本书。", vi: "Trong tay anh ấy đang cầm một quyển sách." }],
  每: [{ zh: "我每天七点起床。", vi: "Hằng ngày tôi thức dậy lúc bảy giờ." }, { zh: "每个学生都有中文书。", vi: "Mỗi học sinh đều có sách tiếng Trung." }],
  万: [{ zh: "这辆车要十万块钱。", vi: "Chiếc xe này giá một trăm nghìn tệ." }, { zh: "这个学校有一万多个学生。", vi: "Ngôi trường này có hơn mười nghìn học sinh." }],
  动: [{ zh: "别动，我给你拍照。", vi: "Đừng nhúc nhích, tôi chụp ảnh cho bạn." }, { zh: "天太冷了，我的手都冻得动不了。", vi: "Trời lạnh quá, tay tôi cóng đến mức không cử động được." }],
  往: [{ zh: "一直往前走，学校就在左边。", vi: "Cứ đi thẳng về phía trước, trường học ở ngay bên trái." }, { zh: "请往这边走。", vi: "Xin mời đi về phía này." }],
  楼: [{ zh: "我家住在三楼。", vi: "Nhà tôi ở tầng ba." }, { zh: "教学楼在图书馆旁边。", vi: "Tòa nhà giảng đường nằm bên cạnh thư viện." }],
  右: [{ zh: "银行在商店的右边。", vi: "Ngân hàng nằm ở bên phải cửa hàng." }, { zh: "前面往右走就到了。", vi: "Phía trước rẽ phải đi một đoạn là tới." }],
  慢: [{ zh: "请说慢一点儿，我听不懂。", vi: "Xin hãy nói chậm một chút, tôi nghe không hiểu." }, { zh: "你走得太慢了，快一点儿吧！", vi: "Bạn đi chậm quá rồi, nhanh lên một chút đi!" }],
  过年: [{ zh: "过年的时候，我们全家人一起吃晚饭。", vi: "Vào dịp Tết, cả nhà chúng tôi cùng nhau ăn cơm tối." }, { zh: "祝你过年快乐！", vi: "Chúc bạn ăn Tết vui vẻ!" }],
  奶茶: [{ zh: "我想喝一杯热奶茶。", vi: "Tôi muốn uống một cốc trà sữa nóng." }, { zh: "这家店的奶茶很好喝。", vi: "Trà sữa của quán này rất ngon." }],
};

const usedCount = new Map();
// Vị trí giữa [ ] được biên tập thủ công, dùng cả khi từ nằm trong cụm lớn hơn.
const reviewed = JSON.parse(await readFile(path.resolve("content/reviewed-examples.json"), "utf8"));
const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
const byLevelFreq = [...words].sort((a, b) => a.lv - b.lv || (a.fq ?? 1e9) - (b.fq ?? 1e9));
for (const w of byLevelFreq) {
  if (reviewed[w.hz] && !reviewed[w.hz][3]) {
    const [marked, vi, tk] = reviewed[w.hz];
    const at = marked.indexOf(`[${w.hz}]`);
    if (at < 0 || !vi) throw new Error(`Ví dụ chưa đánh dấu đúng: ${w.hz}`);
    const zh = marked.replace(`[${w.hz}]`, w.hz);
    if (tk && tk.join("") !== zh.replace(/\p{P}/gu, "")) throw new Error(`Tách từ sai: ${zh}`);
    w.ex = [{ zh, py: pinyinZh(zh, w, at), vi, ...(tk ? { tk } : {}), at }];
    continue;
  }
  if (BEGINNER_EX_OVERRIDE[w.hz]) {
    w.ex = BEGINNER_EX_OVERRIDE[w.hz].map((c) => ({ zh: c.zh, py: pinyinZh(c.zh), vi: c.vi }));
    continue;
  }
  const cs = [...w.hz];
  let best = null;
  for (const c of cs) {
    const l = charIndex.get(c) || [];
    if (!best || l.length < best.length) best = l;
  }
  if (!best) continue;
  const cand = [];
  for (const i of best) {
    const s = sentences[i];
    if (!s.zh.includes(w.hz)) continue;
    if (s.zh.includes("得标")) continue;
    const viText = s.vi ?? exVi[s.zh] ?? "";
    if (/(?<!lông\s)\bmày\b|\btao(?!\s+nhã)\b|\bcút đi\b/i.test(viText)) continue;
    // Không dùng chuỗi con làm phương án dự phòng. Hai bộ tách từ phải đồng ý.
    if (!viText || !s.segs?.includes(w.hz)) continue;
    if (w.lv <= 2 && [...s.zh].filter((c) => /\p{Script=Han}/u.test(c) && (charLevel.get(c) ?? 9) > w.lv).length >= 4) continue;
    s.boundaries ??= new Set([...Array.from(segmenter.segment(s.zh), (part) => part.index), s.zh.length]);
    const start = s.zh.indexOf(w.hz);
    if (start !== s.zh.lastIndexOf(w.hz) || !s.boundaries.has(start) || !s.boundaries.has(start + w.hz.length)) continue;
    if ((w.hz === "个人" && /[一二三四五六七八九十几两多]个人/.test(s.zh)) ||
        (w.hz === "以及" && s.zh.includes("以及时"))) continue;
    const score =
      Math.max(0, s.diff - w.lv) * 180 +
      Math.abs(s.len - (w.lv <= 2 ? 7 : 9)) * 0.5 +
      (usedCount.get(s.zh) ?? 0) * 8;
    cand.push([score, s]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  const ex = [];
  const seen = new Set();
  for (const [, s] of cand) {
    if (seen.has(s.zh)) continue;
    seen.add(s.zh);
    usedCount.set(s.zh, (usedCount.get(s.zh) ?? 0) + 1);
    ex.push({ zh: s.zh, py: pinyinZh(s.zh), vi: s.vi ?? exVi[s.zh], en: s.vi ?? exVi[s.zh] ? undefined : s.en });
    if (ex.length >= 3) break;
  }
  if (ex.length) w.ex = ex;
}
for (const w of words) {
  if (!w.ex?.length && customEx[w.hz]?.length) {
    w.ex = customEx[w.hz].slice(0, 2).map((c) => ({ zh: c.zh, py: pinyinZh(c.zh), vi: c.vi }));
  }
}

const supplementalWords = new Map(words.filter((w) => w.lv >= 5).map((w) => [w.hz, w]));
for (const [hz, example] of await loadSupplementalExamples()) {
  const word = supplementalWords.get(hz);
  if (!word || word.ex?.length) throw new Error(`Không thể bổ sung ví dụ HSK 5–9 cho ${hz}`);
  word.ex = [example];
}

// ---------- 6. Chia bài ----------
for (const w of words) for (const e of w.ex ?? []) {
  if (e.tk) continue;
  const tk = segmentSentence(e.zh);
  if (tk && tk.length >= 3 && tk.length <= 8) e.tk = tk;
}
// Fourth field: approve an existing sentence in place without replacing the other examples.
for (const w of words) {
  const [marked, vi, , inPlace] = reviewed[w.hz] ?? [];
  if (!inPlace) continue;
  const target = `[${w.hz}]`;
  if (inPlace === "first") {
    const at = marked.indexOf(target);
    const zh = marked.replace(target, w.hz);
    w.ex[0] = { zh, vi, at, py: pinyinZh(zh, w, at), tk: reviewed[w.hz][2] };
    continue;
  }
  const ex = w.ex?.find(e => e.zh === marked.replace(target, w.hz) && e.vi === vi);
  if (!ex || !marked.includes(target)) throw new Error(`Câu đã duyệt thay đổi: ${w.hz}`);
  ex.at = marked.indexOf(target);
}
applyReadings(words);
const LEVEL_NAMES = {
  1: ["HSK 1", "Nhập môn", "Chào hỏi, số đếm, gia đình, thời gian — đặt nền phát âm và chữ Hán cơ bản."],
  2: ["HSK 2", "Sơ cấp", "Mua sắm, ăn uống, đi lại — giao tiếp đơn giản hằng ngày."],
  3: ["HSK 3", "Sơ cấp nâng cao", "Kể chuyện, mô tả, so sánh — đủ dùng khi du lịch Trung Quốc."],
  4: ["HSK 4", "Trung cấp", "Thảo luận chủ đề quen thuộc, đọc văn bản ngắn, công việc."],
  5: ["HSK 5", "Trung cấp nâng cao", "Đọc báo, xem phim, trình bày quan điểm mạch lạc."],
  6: ["HSK 6", "Cao trung cấp", "Văn viết, chuyên ngành, diễn đạt tinh tế."],
  7: ["HSK 7–9", "Cao cấp", "Học thuật, chuyên môn, thành ngữ — tiến tới trình độ gần bản ngữ."],
};
// Lộ trình sư phạm 10 bài đầu (Chặng 1) của HSK 1 dành cho người mới bắt đầu (thay vì đẩy hư từ 的, 了 lên Bài 1)
const HSK1_CURATED_LESSONS = [
  ["Chào hỏi & Lịch sự", ["我", "你", "您", "好", "谢谢", "不客气", "对不起", "没关系", "请", "再见"]],
  ["Xưng hô & Giới thiệu", ["他", "她", "我们", "你们", "他们", "是", "叫", "什么", "名字", "人"]],
  ["Trường lớp & Tiếng Trung", ["老师", "学生", "同学", "朋友", "中国", "汉语", "中文", "汉字", "吗", "呢"]],
  ["Số đếm 0–9", ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"]],
  ["Số lượng & Tuổi", ["十", "百", "千", "两", "几", "多少", "个", "本", "口", "岁"]],
  ["Gia đình", ["家", "家人", "爸爸", "妈妈", "哥哥", "姐姐", "弟弟", "妹妹", "儿子", "女儿"]],
  ["Sở hữu & Câu cơ bản", ["的", "有", "没有", "不", "很", "也", "都", "这", "那", "谁"]],
  ["Thời gian & Ngày giờ", ["今天", "明天", "昨天", "现在", "年", "月", "日", "星期", "点", "分"]],
  ["Ăn uống hằng ngày", ["吃", "喝", "水", "茶", "牛奶", "米饭", "面条儿", "包子", "饺子", "水果"]],
  ["Đi lại & Địa điểm", ["在", "去", "来", "回", "到", "学校", "医院", "商店", "饭店", "了"]],
];

await mkdir(path.join(OUT, "hsk"), { recursive: true });
await mkdir(SRC_DATA, { recursive: true });
const meta = [];
const charsUsed = new Set();
for (let lv = 1; lv <= 7; lv++) {
  const byFreq = words.filter((w) => w.lv === lv).sort((a, b) => (a.fq ?? 1e9) - (b.fq ?? 1e9));
  // Cố định 100% w.id theo thứ tự gốc để không ảnh hưởng bất kỳ thẻ SRS hay dữ liệu đám mây nào đã lưu
  byFreq.forEach((w, i) => {
    w.id = `h${lv}-${String(i + 1).padStart(4, "0")}`;
    for (const c of w.hz) charsUsed.add(c);
    if (w.tr) for (const c of w.tr) charsUsed.add(c);
  });

  const lessons = [];
  let list = byFreq;
  if (lv === 1) {
    const byHz = new Map(byFreq.map((w) => [w.hz, w]));
    const picked = new Set();
    for (const [topicTitle, hzList] of HSK1_CURATED_LESSONS) {
      const chunk = [];
      for (const hz of hzList) {
        const w = byHz.get(hz);
        if (w && !picked.has(w.id)) {
          picked.add(w.id);
          chunk.push(w);
        }
      }
      const idx = lessons.length + 1;
      lessons.push({ id: `h1-l${String(idx).padStart(3, "0")}`, level: 1, index: idx, title: `Bài ${idx} · ${topicTitle}`, words: chunk });
    }
    list = byFreq.filter((w) => !picked.has(w.id));
  }

  for (let i = 0; i < list.length; i += LESSON_SIZE) {
    const idx = lessons.length + 1;
    let chunk = list.slice(i, i + LESSON_SIZE);
    // gộp phần lẻ quá nhỏ vào bài trước
    if (chunk.length < 5 && lessons.length) { lessons[lessons.length - 1].words.push(...chunk); break; }
    lessons.push({ id: `h${lv}-l${String(idx).padStart(3, "0")}`, level: lv, index: idx, title: `Bài ${idx}`, words: chunk });
  }
  const [name, short, desc] = LEVEL_NAMES[lv];
  // bỏ trường undefined cho nhẹ
  const json = JSON.stringify({ level: lv, name, wordCount: byFreq.length, lessons }, (k, v) => (v === undefined ? undefined : v));
  await writeFile(path.join(OUT, "hsk", `${lv}.json`), json);
  meta.push({ level: lv, name, short, desc, wordCount: byFreq.length, lessonCount: lessons.length });
  log(`${name}: ${byFreq.length} từ, ${lessons.length} bài, ${(json.length / 1024).toFixed(0)} KB`);
}
await writeFile(path.join(SRC_DATA, "levels.json"), JSON.stringify(meta, null, 2));

await import("./build-syllabus.mjs");

// ---------- 7. Thông tin chữ (ưu tiên nghĩa hiện đại dễ hiểu cho người học trước từ điển cổ Thiều Chửu) ----------
const MORPHEME_NV_OVERRIDE = {
  表: "bề ngoài, biểu đạt, bảng biểu; đồng hồ",
  复: "phức tạp, lặp lại, khôi phục (复杂, 复习)",
  複: "phức tạp, kép, lặp lại (複雜, 複習)",
  習: "học tập, thực hành (學習)",
  没: "không có, chưa (没有, 没关系)",
  谢: "cảm ơn, tạ ơn (谢谢)",
  客: "khách, lịch sự (不客气)",
  系: "hệ, mối liên hệ (没关系)",
  语: "ngôn ngữ, tiếng (汉语)",
  汉: "tiếng Hán, chữ Hán (汉语, 汉字)",
  师: "thầy cô giáo, bậc thầy (老师)",
  习: "học tập, thực hành (学习)",
  喜: "vui mừng, yêu thích (喜欢)",
  欢: "vui vẻ, thích (喜欢)",
  饭: "cơm, bữa ăn (米饭, 吃饭)",
  识: "biết, quen biết (认识)",
  诉: "nói cho biết, kể (告诉)",
  觉: "cảm thấy; giấc ngủ (觉得, 睡觉)",
};
const singleCharModernVi = new Map();
for (const w of byLevelFreq) {
  if ([...w.hz].length === 1 && !singleCharModernVi.has(w.hz) && w.vi?.length) {
    singleCharModernVi.set(w.hz, smartTruncate(w.vi.slice(0, 2).join("; "), 95));
  }
}
const chars = {};
// Bảng ánh xạ Phồn -> Giản để các chữ Phồn thể trong chars.json kế thừa nghĩa hiện đại, bộ thủ, Hán Việt từ chữ Giản thể gốc
const t2sChar = new Map();
const s2tCharObj = {};
const allSingleSimp = new Set([...tradVotes.keys(), ...charsUsed]);
for (const [simp] of cvBySimp) {
  if ([...simp].length === 1 && /\p{Script=Han}/u.test(simp)) allSingleSimp.add(simp);
}
for (const sCh of allSingleSimp) {
  const bestT = bestTradChar(sCh);
  if (bestT !== sCh) {
    s2tCharObj[sCh] = bestT;
    if (!t2sChar.has(bestT)) t2sChar.set(bestT, sCh);
  }
}
for (const w of words) {
  if (!w.tr) continue;
  const sc = [...w.hz];
  const tc = [...w.tr];
  if (sc.length === tc.length) {
    sc.forEach((sCh, i) => {
      const tCh = tc[i];
      if (sCh !== tCh && !t2sChar.has(tCh)) t2sChar.set(tCh, sCh);
    });
  }
}
// Tạo bảng cụm từ đa tự ưu tiên trước (xử lý chính xác chữ 1-nhiều như 发/干/面/里/后/时/从)
const s2tPhraseObj = {};
for (const [k, v] of Object.entries(TRAD_WORD_OVERRIDE)) {
  if ([...k].length >= 2 && k !== v) s2tPhraseObj[k] = v;
}
for (const w of words) {
  if (!w.tr || [...w.hz].length < 2) continue;
  const naive = [...w.hz].map((c) => s2tCharObj[c] ?? c).join("");
  if (naive !== w.tr && !s2tPhraseObj[w.hz]) {
    s2tPhraseObj[w.hz] = w.tr;
  }
}
const s2tData = { phrases: s2tPhraseObj, chars: s2tCharObj };
await writeFile(path.join(OUT, "s2t.json"), JSON.stringify(s2tData));
await writeFile(path.join(SRC_DATA, "s2t.json"), JSON.stringify(s2tData));
log(`s2t.json: ${Object.keys(s2tPhraseObj).length} cụm ưu tiên, ${Object.keys(s2tCharObj).length} chữ đơn`);

for (const c of charsUsed) {
  if (!/\p{Script=Han}/u.test(c)) continue;
  const baseSimp = t2sChar.get(c) ?? c;
  const m = mmah.get(c) ?? mmah.get(baseSimp);
  const tr = TRAD_CHAR_OVERRIDE[c] || [...(cvBySimp.get(c)?.[0]?.trad || c)][0];
  const cvDefs = cleanDefs((cvBySimp.get(baseSimp) ?? cvBySimp.get(c) ?? []).filter((x) => !/^[A-Z]/.test(x.pn)).flatMap((x) => x.defs), baseSimp);
  const modernCv = cvDefs.find((d) => !/^dùng trong /i.test(d));
  const modernNv = MORPHEME_NV_OVERRIDE[c] || MORPHEME_NV_OVERRIDE[baseSimp] || NV_EXTRA[baseSimp] || singleCharModernVi.get(baseSimp) || NV_EXTRA[tr] || modernCv;
  const info = {
    hv: HV_OVERRIDE[baseSimp] || HV_OVERRIDE[c] || HV_OVERRIDE[tr] || hvMap.get(tr) || hvMap.get(c) || hvMap.get(baseSimp),
    nv: modernNv || tcMeaning.get(c) || tcMeaning.get(tr) || tcMeaning.get(baseSimp),
    rad: m?.radical,
    dec: m?.decomposition && m.decomposition !== "？" ? m.decomposition : undefined,
    ety: m?.etymology?.hint,
    def: m?.definition,
  };
  chars[c] = info;
}
await writeFile(path.join(OUT, "chars.json"), JSON.stringify(chars));
log(`chars.json: ${Object.keys(chars).length} chữ`);

// ---------- 8. Âm tiết pinyin -> chữ đại diện ----------
const syl = {};
const addSyl = (pn, hz, rank) => {
  const m = normPn(pn).match(/^([a-z]+)([1-5])$/);
  if (!m) return;
  const [, s, t] = m;
  syl[s] ??= {};
  const cur = syl[s][t];
  if (!cur || rank < cur[1]) syl[s][t] = [hz, rank];
};
for (const w of words) {
  if ([...w.hz].length === 1) {
    addSyl(w.pn, w.hz, w.fq ?? 1e8);
  } else {
    const chs = [...w.hz];
    const pns = w.pn.trim().split(/\s+/);
    if (chs.length === pns.length) {
      chs.forEach((ch, idx) => addSyl(pns[idx], ch, 1e7 + w.lv * 10000 + (w.fq ?? 9999)));
    }
  }
}
for (const [simp, es] of cvBySimp) if ([...simp].length === 1 && /\p{Script=Han}/u.test(simp)) for (const e of es) addSyl(e.pn, simp, 1e9);
const sylOut = {};
for (const [s, tones] of Object.entries(syl)) {
  if (s === "xx" || s === "r") continue;
  sylOut[s] = Object.fromEntries(Object.entries(tones).filter(([, [hz]]) => /\p{Script=Han}/u.test(hz)).map(([t, [hz]]) => [t, hz]));
}
await writeFile(path.join(OUT, "syllables.json"), JSON.stringify(sylOut));
log(`syllables.json: ${Object.keys(sylOut).length} âm tiết`);

// ---------- 9. Từ điển ----------
// đồng bộ nghĩa chuẩn hóa HSK & gắn cấp HSK đúng theo cách đọc (tránh gắn HSK 1 cho 吗 [ma3] "morphin")
const hskLevel = new Map(words.map((w) => [w.hz, w.lv]));
const hskLevelByKey = new Map();
for (const w of words) {
  const k = `${w.hz}|${normPn(w.pn)}`;
  hskLevelByKey.set(k, Math.min(hskLevelByKey.get(k) ?? 99, w.lv));
}
const hskMatchedHz = new Set();
for (const e of dict) {
  const k = `${e[0]}|${normPn(e[2])}`;
  if (hskLevelByKey.has(k)) hskMatchedHz.add(e[0]);
}
const hskSet = new Set(hskLevel.keys());
for (const e of dict) {
  const k = `${e[0]}|${normPn(e[2])}`;
  const exactLv = hskLevelByKey.get(k);
  const fallbackLv = !hskMatchedHz.has(e[0]) && !/^[A-Z]/.test(e[2]) ? hskLevel.get(e[0]) : undefined;
  const resolvedLv = e[0] === "只" && e[1] === "秖" ? undefined : exactLv ?? fallbackLv;
  if (VI_OVERRIDE[e[0]] && resolvedLv !== undefined && !/^[A-Z]/.test(e[2])) {
    e[3] = VI_OVERRIDE[e[0]].join(" / ");
  }
  if (resolvedLv !== undefined) e.push(resolvedLv);
}
dict.sort((a, b) => (hskSet.has(b[0]) - hskSet.has(a[0])) || a[0].length - b[0].length);
const dictJson = JSON.stringify(dict);
await writeFile(path.join(OUT, "dict.json"), dictJson);
log(`dict.json: ${dict.length} mục, ${(dictJson.length / 1024 / 1024).toFixed(1)} MB`);
const dictCore = dict.slice(0, 30000);
const dictCoreJson = JSON.stringify(dictCore);
await writeFile(path.join(OUT, "dict-core.json"), dictCoreJson);
log(`dict-core.json: ${dictCore.length} mục, ${(dictCoreJson.length / 1024 / 1024).toFixed(1)} MB`);

// ---------- 10. Câu luyện shadowing theo cấp (HSK 1–6 + 60 câu HSK 7–9 = 420 câu) ----------
const shadow = {};
for (let lv = 1; lv <= 7; lv++) {
  const maxLen = lv === 7 ? 26 : 16;
  const pick = sentences
    .filter((s) => {
      const matchLv = lv === 7 ? s.diff >= 7 : s.diff === lv;
      if (!matchLv || s.len < 5 || s.len > maxLen) return false;
      const viText = s.vi ?? exVi[s.zh] ?? "";
      if (!viText.trim()) return false;
      if (/(?<!lông\s)\bmày\b|\btao(?!\s+nhã)\b|\bcút đi\b/i.test(viText)) return false;
      return true;
    })
    .sort((a, b) => a.len - b.len);
  const chosen = [];
  const seen = new Set();
  for (const s of pick) {
    if (seen.has(s.zh)) continue;
    seen.add(s.zh);
    const zhNorm = s.zh.replace(/\?$/, "？");
    const viVal = s.vi ?? exVi[s.zh];
    chosen.push({ zh: zhNorm, py: pinyinZh(zhNorm), vi: viVal });
    if (chosen.length >= 60) break;
  }
  if (lv === 7) {
    const academic = JSON.parse(await readFile(path.resolve("content/advanced-shadowing.json"), "utf8"));
    chosen.splice(0, academic.length, ...academic);
  }
  chosen.forEach(correctReading);
  shadow[lv] = chosen;
}
await writeFile(path.join(OUT, "sentences.json"), JSON.stringify(shadow, (k, v) => (v === undefined ? undefined : v)));
log(`sentences.json: ${Object.values(shadow).reduce((a, l) => a + l.length, 0)} câu`);

// ---------- Báo cáo ----------
const pct = (n) => `${((n / words.length) * 100).toFixed(1)}%`;
console.log("\n=== Độ phủ dữ liệu ===");
console.log("Nghĩa Việt :", pct(words.filter((w) => w.vi.length).length));
console.log("Hán Việt   :", pct(words.filter((w) => w.hv).length));
console.log("Câu ví dụ  :", pct(words.filter((w) => w.ex).length));
console.log("Ví dụ có tiếng Việt:", pct(words.filter((w) => w.ex?.some((e) => e.vi)).length));
log("Xong.");
