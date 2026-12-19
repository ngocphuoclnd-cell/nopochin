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
// "中央黨校|中央党校[Zhong1 yang1 Dang3 xiao4]" -> "中央党校"; "您[nin2]" -> "您"
const cleanRef = (d) => d
  .replace(/(\S+?)\|(\S+?)\[[^\]]*\]/g, "$2")
  .replace(/(\p{Script=Han}+)\[[^\]]*\]/gu, "$1")
  .replace(/\s{2,}/g, " ")
  .trim();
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
  const defs = defsRaw.split("/").map((d) => cleanRef(d.trim())).filter((d) => d && !/^(CL|LT):/.test(d));
  if (!defs.length) continue;
  const key = `${simp}|${normPn(pn)}`;
  if (!cvByKey.has(key)) cvByKey.set(key, defs);
  else cvByKey.get(key).push(...defs);
  if (!cvBySimp.has(simp)) cvBySimp.set(simp, []);
  cvBySimp.get(simp).push({ trad, pn, defs });
  for (const c of simp) simpChars.add(c);
  [...trad].forEach((c, i) => { if (c !== [...simp][i]) tradOnlyCandidates.add(c); });
  if (!/[A-Za-z0-9]/.test(simp)) {
    let vi = defs.join(" / ");
    if (vi.length > 220) vi = vi.slice(0, 217) + "…";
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
    .replace(/^\s*1\.\s*/, "").replace(/<[^>]+>/g, "").split(/\.\s/)[0].trim();
  for (const k of keys) {
    if ([...k].length !== 1) continue;
    hvMap.set(k, reading);
    if (first) tcMeaning.set(k, first.slice(0, 80));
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
  乐: "lạc", 着: "trước",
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

// làm sạch nghĩa: đưa nghĩa "họ ..." và "(cách đọc ở Đài Loan)" xuống cuối, rút gọn chú thích dài
const cleanDefs = (defs) => {
  const out = [];
  const later = [];
  for (let d of defs) {
    d = d.replace(/\s*\((?:Lưu ý|Note)[^)]*\)/gi, "").replace(/\s*\(cách đọc ở Đài Loan[^)]*\)/gi, "").replace(/\[[a-zA-Z:]+\d(?: [a-zA-Z:]+\d)*\]/g, "").trim();
    if (!d || /^(biến thể|variant|xem |dùng trong )/i.test(d)) continue;
    if (/^họ(\s|$|,|;)/i.test(d) || /^(tên|viết tắt)/i.test(d)) later.push(d);
    else out.push(d.length > 90 ? d.slice(0, 88) + "…" : d);
  }
  return [...new Set([...out, ...later])];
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
  const defsOf = (f) => cleanDefs(cvByKey.get(`${w.simplified}|${normPn(f.transcriptions.numeric)}`) ?? []);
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
  vi = cleanDefs(vi).slice(0, 5);
  if (!vi.length && VI_EXTRA[w.simplified]) {
    vi = VI_EXTRA[w.simplified];
  }
  if (!vi.length && w.simplified.length > 1 && w.simplified.endsWith("儿")) {
    const base = w.simplified.slice(0, -1);
    const baseEntries = cvBySimp.get(base);
    vi = cleanDefs(baseEntries ? baseEntries.flatMap((x) => x.defs) : []).slice(0, 5);
    if (!vi.length && VI_EXTRA[base]) vi = VI_EXTRA[base];
  }
  const cleanPinyin = form.transcriptions.pinyin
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
    pos: w.pos?.length ? w.pos : undefined,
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
  for (let i = 1; i < chars.length; i++) {
    if (hanPi[i] >= 0 && chars[i] === chars[i - 1] && chars[i - 2] !== chars[i] && chars[i + 1] !== chars[i]) {
      if (isNeutralAA(chars[i - 1] + chars[i])) pys[hanPi[i]] = stripTone(pys[hanPi[i]]);
    }
  }
  return pys.join(" ");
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

// độ khó của chữ = cấp HSK thấp nhất của từ chứa nó
const charLevel = new Map();
for (const w of words) for (const c of w.hz) charLevel.set(c, Math.min(charLevel.get(c) ?? 99, w.lv));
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
  for (const c of chars) if (/\p{Script=Han}/u.test(c)) diff = Math.max(diff, charLevel.get(c) ?? 9);
  const s = { zh, vi, en, diff, len: hanCount };
  const idx = sentences.push(s) - 1;
  for (const c of new Set(chars)) {
    if (!charIndex.has(c)) charIndex.set(c, []);
    charIndex.get(c).push(idx);
  }
}
log(`Câu ví dụ hợp lệ: ${sentences.length}`);
// bản dịch tiếng Việt do NopoChin biên soạn cho câu chưa có cặp Việt trên Tatoeba
const exVi = JSON.parse(await readFile(path.resolve("content/example-vi.json"), "utf8"));
let customEx = {};
try {
  customEx = JSON.parse(await readFile(path.resolve("content/custom-examples.json"), "utf8"));
} catch {
  customEx = {};
}

const usedCount = new Map();
const byLevelFreq = [...words].sort((a, b) => a.lv - b.lv || (a.fq ?? 1e9) - (b.fq ?? 1e9));
for (const w of byLevelFreq) {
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
    const score = Math.max(0, s.diff - w.lv) * 10 + (s.vi ? 0 : 4) + Math.abs(s.len - 9) * 0.5 + (usedCount.get(s.zh) ?? 0) * 8;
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
// tách từ câu ví dụ (phục vụ dạng bài sắp xếp câu): ít từ nhất, ưu tiên từ HSK
const hskWordSet = new Set(words.map((w) => w.hz));
function segmentSentence(text) {
  const chars = [...text.replace(/[，。！？、：；“”‘’（）《》,.!?\s]/g, "")];
  if (chars.some((c) => !/\p{Script=Han}/u.test(c))) return null;
  const n = chars.length, cost = new Array(n + 1).fill(Infinity), back = new Array(n + 1).fill(0);
  cost[0] = 0;
  for (let j = 1; j <= n; j++) for (let len = 1; len <= Math.min(4, j); len++) {
    const w = chars.slice(j - len, j).join("");
    const c = len === 1 ? 1 : hskWordSet.has(w) ? 1 : cvBySimp.has(w) ? 1.5 : Infinity;
    if (cost[j - len] + c < cost[j]) { cost[j] = cost[j - len] + c; back[j] = len; }
  }
  const out = [];
  for (let j = n; j > 0; j -= back[j]) out.unshift(chars.slice(j - back[j], j).join(""));
  return out.length >= 3 && out.length <= 8 ? out : null;
}
for (const w of words) for (const e of w.ex ?? []) { const tk = segmentSentence(e.zh); if (tk) e.tk = tk; }
const LEVEL_NAMES = {
  1: ["HSK 1", "Nhập môn", "Chào hỏi, số đếm, gia đình, thời gian — đặt nền phát âm và chữ Hán cơ bản."],
  2: ["HSK 2", "Sơ cấp", "Mua sắm, ăn uống, đi lại — giao tiếp đơn giản hằng ngày."],
  3: ["HSK 3", "Sơ cấp nâng cao", "Kể chuyện, mô tả, so sánh — đủ dùng khi du lịch Trung Quốc."],
  4: ["HSK 4", "Trung cấp", "Thảo luận chủ đề quen thuộc, đọc văn bản ngắn, công việc."],
  5: ["HSK 5", "Trung cấp nâng cao", "Đọc báo, xem phim, trình bày quan điểm mạch lạc."],
  6: ["HSK 6", "Cao trung cấp", "Văn viết, chuyên ngành, diễn đạt tinh tế."],
  7: ["HSK 7–9", "Cao cấp", "Học thuật, chuyên môn, thành ngữ — tiến tới trình độ gần bản ngữ."],
};
await mkdir(path.join(OUT, "hsk"), { recursive: true });
await mkdir(SRC_DATA, { recursive: true });
const meta = [];
const charsUsed = new Set();
for (let lv = 1; lv <= 7; lv++) {
  const list = words.filter((w) => w.lv === lv).sort((a, b) => (a.fq ?? 1e9) - (b.fq ?? 1e9));
  const lessons = [];
  list.forEach((w, i) => {
    w.id = `h${lv}-${String(i + 1).padStart(4, "0")}`;
    for (const c of w.hz) charsUsed.add(c);
  });
  for (let i = 0; i < list.length; i += LESSON_SIZE) {
    const idx = lessons.length + 1;
    let chunk = list.slice(i, i + LESSON_SIZE);
    // gộp phần lẻ quá nhỏ vào bài trước
    if (chunk.length < 5 && lessons.length) { lessons[lessons.length - 1].words.push(...chunk); break; }
    lessons.push({ id: `h${lv}-l${String(idx).padStart(3, "0")}`, level: lv, index: idx, title: `Bài ${idx}`, words: chunk });
  }
  const [name, short, desc] = LEVEL_NAMES[lv];
  // bỏ trường undefined cho nhẹ
  const json = JSON.stringify({ level: lv, name, wordCount: list.length, lessons }, (k, v) => (v === undefined ? undefined : v));
  await writeFile(path.join(OUT, "hsk", `${lv}.json`), json);
  meta.push({ level: lv, name, short, desc, wordCount: list.length, lessonCount: lessons.length });
  log(`${name}: ${list.length} từ, ${lessons.length} bài, ${(json.length / 1024).toFixed(0)} KB`);
}
await writeFile(path.join(SRC_DATA, "levels.json"), JSON.stringify(meta, null, 2));

// ---------- 7. Thông tin chữ ----------
const chars = {};
for (const c of charsUsed) {
  const m = mmah.get(c);
  const tr = [...(cvBySimp.get(c)?.[0]?.trad || c)][0];
  const info = { hv: HV_OVERRIDE[c] || HV_OVERRIDE[tr] || hvMap.get(tr) || hvMap.get(c), nv: tcMeaning.get(tr) || tcMeaning.get(c) || NV_EXTRA[c] || NV_EXTRA[tr], rad: m?.radical, dec: m?.decomposition && m.decomposition !== "？" ? m.decomposition : undefined, ety: m?.etymology?.hint, def: m?.definition };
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
for (const w of words) if ([...w.hz].length === 1) addSyl(w.pn, w.hz, w.fq ?? 1e8);
for (const [simp, es] of cvBySimp) if ([...simp].length === 1 && /\p{Script=Han}/u.test(simp)) for (const e of es) addSyl(e.pn, simp, 1e9);
const sylOut = {};
for (const [s, tones] of Object.entries(syl)) {
  sylOut[s] = Object.fromEntries(Object.entries(tones).map(([t, [hz]]) => [t, hz]));
}
await writeFile(path.join(OUT, "syllables.json"), JSON.stringify(sylOut));
log(`syllables.json: ${Object.keys(sylOut).length} âm tiết`);

// ---------- 9. Từ điển ----------
// ưu tiên từ HSK lên đầu để tra nhanh hơn, kèm cấp HSK
const hskLevel = new Map(words.map((w) => [w.hz, w.lv]));
const hskSet = new Set(hskLevel.keys());
for (const e of dict) if (hskLevel.has(e[0])) e.push(hskLevel.get(e[0]));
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
