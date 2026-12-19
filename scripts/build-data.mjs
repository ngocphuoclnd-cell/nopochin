// Gộp các nguồn mở thành dữ liệu JSON cho web.
// Chạy: npm run data:build  (cần chạy data:fetch trước)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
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
};
// Ghi đè Pinyin hiển thị chuẩn thanh nhẹ / cuốn lưỡi cho từ vựng cốt lõi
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
  const trad = form.traditional !== w.simplified ? form.traditional : undefined;
  words.push({
    hz: w.simplified,
    tr: trad,
    py: cleanPinyin,
    pn: form.transcriptions.numeric,
    hv: hanViet(w.simplified, form.traditional, form.transcriptions.numeric),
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

function pinyinZh(text) {
  const chars = [...text];
  const pys = pinyin(text, { type: "array", nonZh: "consecutive" });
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
  if (hanCount < 4 || hanCount > 20) continue;
  if (chars.some((c) => tradOnly.has(c))) continue;
  if (/[A-Za-z0-9]/.test(zh)) continue;
  const vi = vieLinks.get(id);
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
};

const usedCount = new Map();
const byLevelFreq = [...words].sort((a, b) => a.lv - b.lv || (a.fq ?? 1e9) - (b.fq ?? 1e9));
for (const w of byLevelFreq) {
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
    const hasVi = !!viText;
    const tokenMatch = !s.segs || s.segs.includes(w.hz);
    const score =
      Math.max(0, s.diff - w.lv) * 180 +
      (tokenMatch ? 0 : 22000) +
      (hasVi ? 0 : 50000) +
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
    if (ex.length >= 2) break;
  }
  if (ex.length) w.ex = ex;
}
for (const w of words) {
  if (!w.ex?.length && customEx[w.hz]?.length) {
    w.ex = customEx[w.hz].slice(0, 2).map((c) => ({ zh: c.zh, py: pinyinZh(c.zh), vi: c.vi }));
  }
}

// ---------- 6. Chia bài ----------
for (const w of words) for (const e of w.ex ?? []) { const tk = segmentSentence(e.zh); if (tk && tk.length >= 3 && tk.length <= 8) e.tk = tk; }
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

// ---------- 7. Thông tin chữ (ưu tiên nghĩa hiện đại dễ hiểu cho người học trước từ điển cổ Thiều Chửu) ----------
const MORPHEME_NV_OVERRIDE = {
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
for (const c of charsUsed) {
  const m = mmah.get(c);
  const tr = [...(cvBySimp.get(c)?.[0]?.trad || c)][0];
  const cvDefs = cleanDefs((cvBySimp.get(c) ?? []).filter((x) => !/^[A-Z]/.test(x.pn)).flatMap((x) => x.defs), c);
  const modernCv = cvDefs.find((d) => !/^dùng trong /i.test(d));
  const modernNv = MORPHEME_NV_OVERRIDE[c] || NV_EXTRA[c] || singleCharModernVi.get(c) || NV_EXTRA[tr] || modernCv;
  const info = {
    hv: HV_OVERRIDE[c] || HV_OVERRIDE[tr] || hvMap.get(tr) || hvMap.get(c),
    nv: modernNv || tcMeaning.get(tr) || tcMeaning.get(c),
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
  sylOut[s] = Object.fromEntries(Object.entries(tones).map(([t, [hz]]) => [t, hz]));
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
  const resolvedLv = exactLv ?? fallbackLv;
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

// ---------- 10. Câu luyện shadowing theo cấp ----------
const shadow = {};
for (let lv = 1; lv <= 6; lv++) {
  const pick = sentences
    .filter((s) => s.diff === lv && s.len >= 5 && s.len <= 16)
    .sort((a, b) => (b.vi ? 1 : 0) - (a.vi ? 1 : 0) || a.len - b.len);
  const chosen = [];
  const seen = new Set();
  for (const s of pick) {
    if (seen.has(s.zh)) continue;
    seen.add(s.zh);
    chosen.push({ zh: s.zh, py: pinyinZh(s.zh), vi: s.vi ?? exVi[s.zh], en: s.vi ?? exVi[s.zh] ? undefined : s.en });
    if (chosen.length >= 60) break;
  }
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
