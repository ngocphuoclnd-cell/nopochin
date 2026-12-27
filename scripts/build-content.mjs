// Xử lý nội dung tự soạn (bài đọc, ngữ pháp, giao tiếp): tách từ, thêm pinyin & nghĩa.
// Chạy: npm run content:build  (cần data-raw/CVDICT.u8 từ data:fetch)
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { pinyin } from "pinyin-pro";

const RAW = path.resolve("data-raw");
const CONTENT = path.resolve("content");
const OUT = path.resolve("src/data");

const MARKS = { a: ["ā", "á", "ǎ", "à", "a"], e: ["ē", "é", "ě", "è", "e"], i: ["ī", "í", "ǐ", "ì", "i"], o: ["ō", "ó", "ǒ", "ò", "o"], u: ["ū", "ú", "ǔ", "ù", "u"], ü: ["ǖ", "ǘ", "ǚ", "ǜ", "ü"] };
const TONE_STRIP = { ā: "a", á: "a", ǎ: "a", à: "a", ē: "e", é: "e", ě: "e", è: "e", ī: "i", í: "i", ǐ: "i", ì: "i", ō: "o", ó: "o", ǒ: "o", ò: "o", ū: "u", ú: "u", ǔ: "u", ù: "u", ǖ: "ü", ǘ: "ü", ǚ: "ü", ǜ: "ü" };
const stripTone = (s) => [...s].map((c) => TONE_STRIP[c] ?? c).join("");
function numToMark(syl) {
  const m = syl.match(/^([a-zA-Züv:]+?)([1-5])?$/);
  if (!m) return syl;
  let s = m[1].replace(/u:|v/g, "ü").replace(/U:|V/g, "Ü");
  const tone = Number(m[2] ?? 5);
  if (tone === 5 || tone === 0) return s;
  const low = s.toLowerCase();
  let idx = low.includes("a") ? low.indexOf("a") : low.includes("e") ? low.indexOf("e") : low.includes("ou") ? low.indexOf("o") : -1;
  if (idx < 0) for (let i = low.length - 1; i >= 0; i--) if ("iouü".includes(low[i])) { idx = i; break; }
  if (idx < 0) return s;
  const ch = low[idx];
  const rep = MARKS[ch]?.[tone - 1] ?? ch;
  return s.slice(0, idx) + (s[idx] === ch ? rep : rep.toUpperCase()) + s.slice(idx + 1);
}
const numStrToMarks = (pn) => pn.trim().split(/\s+/).map(numToMark).join(" ");

const AA_KEEP_TONE = new Set([
  "天天", "年年", "日日", "月月", "夜夜", "人人", "家家", "户户", "处处", "事事",
  "时时", "刻刻", "步步", "次次", "层层", "代代", "句句", "字字", "声声", "点点",
  "常常", "往往", "渐渐", "慢慢", "好好", "大大", "小小", "高高", "远远", "早早",
  "明明", "偏偏", "恰恰", "仅仅", "纷纷", "默默", "悄悄", "暗暗", "深深", "紧紧",
]);

// ---- từ điển cho tách từ ----
const cv = new Map();
const aaNeutralSet = new Set();
for (const line of (await readFile(path.join(RAW, "CVDICT.u8"), "utf8")).split(/\r?\n/)) {
  const m = line.match(/^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/);
  if (!m) continue;
  const [, , simp, pn, defs] = m;
  if (/[A-Za-z0-9]/.test(simp)) continue;
  if ([...simp].length === 2 && simp[0] === simp[1] && /5$/.test(pn.trim())) aaNeutralSet.add(simp);
  const isProper = /^[A-Z]/.test(pn.trim());
  const first = defs
    .split("/")
    .map((d) => d.trim())
    .find((d) => d && !/^(CL|LT|Lượng từ)\s*[:：]|^(biến thể|xem |họ )/i.test(d) && !/\((?:slang|tiếng lóng)\)/i.test(d));
  if (first && (!cv.has(simp) || (!isProper && cv.get(simp).proper))) {
    cv.set(simp, {
      vi: first
        .replace(/([\p{Script=Han}A-Za-z0-9]+)\|([\p{Script=Han}A-Za-z0-9]+)(?:\[[^\]]*\])?/gu, "$2")
        .replace(/(\p{Script=Han}+)\[[^\]]*\]/gu, "$1")
        .replace(/\s*\((?:CL|LT|Lượng từ)\s*[:：][^)]*\)/gi, "")
        .replace(/\s*\(?(?:cũng (?:đọc|phát âm)(?: là)?|tiếng Đài Loan (?:đọc|phát âm)(?: là)?|cách (?:đọc|phát âm) ở Đài Loan)\s*[:：]?[^);]*\)?/gi, "")
        .replace(/\[[^\]]+\]/g, "")
        .replace(/\s{2,}/g, " ")
        .trim(),
      py: /^[a-z]/.test(pn.trim()) ? numStrToMarks(pn) : undefined,
      proper: isProper,
    });
  }
}

const hsk = new Map();
const verbChars = new Set();
for (let lv = 1; lv <= 7; lv++) {
  const d = JSON.parse(await readFile(path.resolve(`public/data/hsk/${lv}.json`), "utf8"));
  for (const l of d.lessons) {
    for (const w of l.words) {
      if ([...w.hz].length === 1 && w.pos?.some((p) => p.startsWith("v"))) verbChars.add(w.hz);
      if ([...w.hz].length === 2 && w.hz[0] === w.hz[1] && /5$/.test((w.pn || "").trim())) aaNeutralSet.add(w.hz);
      if (!hsk.has(w.hz)) hsk.set(w.hz, { lv, vi: w.vi[0], hv: w.hv, py: w.py });
    }
  }
}

const MAXLEN = 6;
const isHan = (c) => /\p{Script=Han}/u.test(c);
const isNeutralAA = (w) => [...w].length === 2 && w[0] === w[1] && !AA_KEEP_TONE.has(w) && (aaNeutralSet.has(w) || verbChars.has(w[0]));

// Chặn gộp nhầm các cụm chữ tình cờ trùng tiếng lóng mạng / ngày lễ / địa danh
const NO_MERGE = new Set([
  "几号", "我去", "真香", "小的", "天年", "商水", "五四", "三八", "二度", "三度", "一家", "天上", "都会", "穿着",
]);
// Từ ghép ngữ cảnh & từ cuốn lưỡi 儿 thường gặp trong bài đọc / hội thoại
const CONTEXT_WORDS = new Map([
  ["第一天", { py: "dì yī tiān", vi: "ngày đầu tiên", lv: 2, hv: "đệ nhất thiên" }],
  ["早上好", { py: "zǎo shang hǎo", vi: "chào buổi sáng", lv: 1, hv: "tảo thượng hảo" }],
  ["一下子", { py: "yí xià zi", vi: "thoáng chốc, một loáng", lv: 3, hv: "nhất hạ tử" }],
  ["有点儿", { py: "yǒu diǎnr", vi: "hơi, có chút", lv: 2, hv: "hữu điểm nhi" }],
  ["一点儿", { py: "yì diǎnr", vi: "một chút, một ít", lv: 1, hv: "nhất điểm nhi" }],
  ["一会儿", { py: "yí huìr", vi: "một lát, chốc nữa", lv: 2, hv: "nhất hội nhi" }],
  ["好玩儿", { py: "hǎo wánr", vi: "vui, thú vị", lv: 1, hv: "hảo ngoạn nhi" }],
  ["聊天儿", { py: "liáo tiānr", vi: "nói chuyện, tán gẫu", lv: 3, hv: "liêu thiên nhi" }],
  ["面条儿", { py: "miàn tiáor", vi: "mì sợi", lv: 1, hv: "diện điều nhi" }],
  ["哪儿", { py: "nǎr", vi: "ở đâu, đâu", lv: 1, hv: "na nhi" }],
  ["这儿", { py: "zhèr", vi: "ở đây, chỗ này", lv: 1, hv: "giá nhi" }],
  ["那儿", { py: "nàr", vi: "ở đó, đằng kia", lv: 1, hv: "ná nhi" }],
  ["水电", { py: "shuǐ diàn", vi: "điện nước (sinh hoạt)", lv: 3, hv: "thủy điện" }],
  ["签", { py: "qiān", vi: "ký (hợp đồng, tên)", lv: 4, hv: "thiêm" }],
  ["龙井", { py: "lóng jǐng", vi: "trà Long Tỉnh (danh trà Hàng Châu)", lv: 5, hv: "long tỉnh" }],
  ["刘洋", { py: "liú yáng", vi: "Lưu Dương (tên riêng)", hv: "lưu dương" }],
  ["王明", { py: "wáng míng", vi: "Vương Minh (tên riêng)", hv: "vương minh" }],
  ["阮兰", { py: "ruǎn lán", vi: "Nguyễn Lan (tên riêng)", hv: "nguyễn lan" }],
  ["小明", { py: "xiǎo míng", vi: "Tiểu Minh (tên riêng)", hv: "tiểu minh" }],
  ["小兰", { py: "xiǎo lán", vi: "Tiểu Lan (tên riêng)", hv: "tiểu lan" }],
  ["阿明", { py: "ā míng", vi: "A Minh (tên riêng)", hv: "a minh" }],
  ["柜", { py: "guì", vi: "tủ; quầy; thùng công-ten-nơ", lv: 5, hv: "quỹ" }],
  ["当地", { py: "dāng dì", vi: "địa phương, nơi đó", lv: 4, hv: "đương địa" }],
  ["外地", { py: "wài dì", vi: "nơi khác, tỉnh khác", lv: 4, hv: "ngoại địa" }],
  ["地点", { py: "dì diǎn", vi: "địa điểm, nơi chốn", lv: 3, hv: "địa điểm" }],
  ["产地", { py: "chǎn dì", vi: "nơi sản xuất, xuất xứ", lv: 5, hv: "sản địa" }],
  ["工地", { py: "gōng dì", vi: "công trường", lv: 5, hv: "công địa" }],
  ["基地", { py: "jī dì", vi: "căn cứ, cơ sở", lv: 5, hv: "cơ địa" }],
  ["目的地", { py: "mù dì dì", vi: "điểm đến, nơi đến", lv: 4, hv: "mục đích địa" }],
  ["得以", { py: "dé yǐ", vi: "nhờ vậy mà có thể", lv: 6, hv: "đắc dĩ" }],
  ["快点儿", { py: "kuài diǎnr", vi: "nhanh lên chút", lv: 1, hv: "khoái điểm nhi" }],
  ["下刀子", { py: "xià dāo zi", vi: "mưa dao (ẩn dụ mưa rất to)", lv: 5, hv: "hạ đao tử" }],
]);
for (const k of NO_MERGE) {
  hsk.delete(k);
  cv.delete(k);
}

const NEUTRAL_SECOND_WORDS = new Set([
  "东西", "先生", "朋友", "认识", "知道", "告诉", "意思", "喜欢", "漂亮", "衣服", "便宜",
  "故事", "事情", "时候", "地方", "名字", "妻子", "桌子", "椅子", "杯子", "孩子", "儿子",
  "包子", "饺子", "裤子", "本子", "早上", "晚上", "客气", "关系",
]);
const ERHUA_BASES = new Set(["一点", "有点", "一会", "好玩", "面条", "小孩", "哪", "这", "那", "聊天", "一块", "门", "花"]);
const ZHI3_NEXT = new Set(["知", "穿", "有", "是", "要", "好", "能", "看", "吃", "喝", "想", "学", "说", "做", "买", "去", "来", "用", "在", "会"]);

function fixContextCharPys(chars, hanPi, pys) {
  for (let i = 0; i < chars.length; i++) {
    const pIdx = hanPi[i];
    if (pIdx < 0) continue;
    const ch = chars[i];
    const prev = chars[i - 1] ?? "";
    const next = chars[i + 1] ?? "";
    if (ch === "觉" && /睡[^，。！？]{0,6}$/.test(chars.slice(0, i).join(""))) pys[pIdx] = "jiào";
    if (ch === "只" && ZHI3_NEXT.has(next)) pys[pIdx] = "zhǐ";
    if (ch === "地" && prev && isHan(prev) && next && isHan(next) && !["方", "铁", "图", "球", "面", "板", "址", "位", "区", "点"].includes(next) && !["当", "外", "产", "工", "基", "的"].includes(prev)) {
      pys[pIdx] = "de";
    }
    if (ch === "地" && (["当", "外", "产", "工", "基"].includes(prev) || next === "点" || (prev === "的" && chars[i - 2] === "目"))) {
      pys[pIdx] = "dì";
    }
    if (ch === "得") {
      if (next === "以") {
        pys[pIdx] = "dé";
      } else if (["你", "我", "他", "她", "们", "还", "也", "就", "真"].includes(prev) && ["在", "去", "先", "把", "跟", "向", "给", "多", "快", "早"].includes(next)) {
        pys[pIdx] = "děi";
      } else if (prev && isHan(prev) && !["获", "取", "赢", "所", "难", "不"].includes(prev)) {
        pys[pIdx] = "de";
      }
    }
    if (i >= 1 && ch === prev && chars[i - 2] !== ch && next !== ch && isNeutralAA(prev + ch)) {
      pys[pIdx] = stripTone(pys[pIdx]);
    }
    if (i >= 1 && NEUTRAL_SECOND_WORDS.has(prev + ch)) {
      pys[pIdx] = stripTone(pys[pIdx]);
    }
    if (ch === "不" && prev === "对" && next === "起") pys[pIdx] = "bu";
    if (ch === "子" && ((chars[i - 2] === "一" && prev === "下") || (chars[i - 2] === "下" && prev === "刀"))) pys[pIdx] = "zi";
  }
}

function pinyinZh(text) {
  const chars = [...text];
  const pys = pinyin(text, { type: "array", nonZh: "consecutive" });
  const hanPi = [];
  let pi = 0;
  for (let i = 0; i < chars.length; i++) {
    if (isHan(chars[i])) hanPi[i] = pi++;
    else {
      hanPi[i] = -1;
      if (i === 0 || isHan(chars[i - 1])) pi++;
    }
  }
  fixContextCharPys(chars, hanPi, pys);
  for (let i = 1; i < chars.length; i++) {
    if (chars[i] === "儿" && hanPi[i] >= 0 && hanPi[i - 1] >= 0) {
      const twoBack = (chars[i - 2] ?? "") + chars[i - 1];
      if (ERHUA_BASES.has(twoBack) || ERHUA_BASES.has(chars[i - 1])) {
        pys[hanPi[i - 1]] = pys[hanPi[i - 1]].replace(/r$/, "") + "r";
        pys[hanPi[i]] = "";
      }
    }
  }
  return pys.filter(Boolean).join(" ");
}

/** tách từ bằng quy hoạch động (ít từ nhất, ưu tiên từ ngữ cảnh & HSK) + pinyin theo ngữ cảnh câu */
const wordCost = (w) => {
  if (NO_MERGE.has(w)) return Infinity;
  if (CONTEXT_WORDS.has(w)) return 0.85;
  if ([...w].length === 1) return 1;
  if (hsk.has(w)) return 1;
  if (isNeutralAA(w)) return 1.4;
  if (cv.has(w)) return 1.6;
  return Infinity;
};
function bestSplit(chars) {
  const n = chars.length;
  const cost = new Array(n + 1).fill(Infinity);
  const back = new Array(n + 1).fill(0);
  cost[0] = 0;
  for (let j = 1; j <= n; j++) {
    for (let len = 1; len <= Math.min(MAXLEN, j); len++) {
      const c = cost[j - len] + wordCost(chars.slice(j - len, j).join(""));
      if (c < cost[j]) { cost[j] = c; back[j] = len; }
    }
  }
  const lens = [];
  for (let j = n; j > 0; j -= back[j]) lens.unshift(back[j]);
  return lens;
}

function segment(text, maxLv = 7) {
  const chars = [...text];
  const pys = pinyin(text, { type: "array", nonZh: "consecutive" });
  const charPy = [];
  const hanPi = [];
  let pi = 0;
  for (let i = 0; i < chars.length; i++) {
    if (isHan(chars[i])) {
      hanPi[i] = pi;
      charPy[i] = pys[pi++];
    } else {
      hanPi[i] = -1;
      charPy[i] = "";
      if (i === 0 || isHan(chars[i - 1])) pi++;
    }
  }
  fixContextCharPys(chars, hanPi, pys);
  for (let i = 0; i < chars.length; i++) {
    if (hanPi[i] >= 0) charPy[i] = pys[hanPi[i]];
  }
  const tokens = [];
  let i = 0;
  while (i < chars.length) {
    if (!isHan(chars[i])) {
      let j = i;
      while (j < chars.length && !isHan(chars[j])) j++;
      tokens.push({ t: chars.slice(i, j).join("") });
      i = j;
      continue;
    }
    let end = i;
    while (end < chars.length && isHan(chars[end])) end++;
    for (const len of bestSplit(chars.slice(i, end))) {
      const w = chars.slice(i, i + len).join("");
      const ctxOverride = CONTEXT_WORDS.get(w);
      const info = ctxOverride ?? hsk.get(w);
      const cvInfo = cv.get(w);
      let ctxPy = charPy.slice(i, i + len).join(" ");
      let py = ctxOverride?.py
        ? ctxOverride.py
        : info?.py && (info.py.split(" ").length === len || w.endsWith("儿")) && len > 1
          ? info.py
          : ctxPy;
      if (!ctxOverride && isNeutralAA(w)) {
        py = info?.py && info.py.split(" ").length === 2
          ? info.py
          : cvInfo?.py && cvInfo.py.split(" ").length === 2 && !/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(cvInfo.py.split(" ")[1])
            ? cvInfo.py
            : `${charPy[i]} ${stripTone(charPy[i + 1])}`;
      }
      const baseInfo = len === 2 && w[0] === w[1] ? hsk.get(w[0]) : null;
      let cvVi = cvInfo?.vi;
      if (cvVi && cvInfo?.proper && /\(\d{3,4}-\d{3,4}\)/.test(cvVi) && maxLv <= 4) {
        cvVi = `${cvVi.split(/\s*\(\d{3,4}/)[0].trim()} (tên riêng)`;
      }
      const vi = info?.vi ?? cvVi ?? (baseInfo?.vi ? `${baseInfo.vi} (một chút)` : undefined);
      tokens.push({ t: w, py, vi, lv: info?.lv ?? baseInfo?.lv, hv: info?.hv ?? (baseInfo?.hv ? `${baseInfo.hv} ${baseInfo.hv}` : undefined) });
      i += len;
    }
  }
  return tokens;
}

await mkdir(path.join(OUT, "reading"), { recursive: true });

// ---- bài đọc ----
const readingDir = path.join(CONTENT, "reading");
const files = (await readdir(readingDir)).filter((f) => f.endsWith(".json")).sort();
const index = [];
for (const f of files) {
  const doc = JSON.parse(await readFile(path.join(readingDir, f), "utf8"));
  const paragraphs = doc.paragraphs.map((p) => ({ vi: p.vi, tokens: segment(p.zh, doc.level), zh: p.zh }));
  const charCount = doc.paragraphs.reduce((a, p) => a + [...p.zh].filter(isHan).length, 0);
  const out = { ...doc, paragraphs, charCount };
  await writeFile(path.join(OUT, "reading", `${doc.slug}.json`), JSON.stringify(out, (k, v) => (v === undefined ? undefined : v)));
  index.push({ slug: doc.slug, title: doc.title, titleVi: doc.titleVi, level: doc.level, topic: doc.topic, charCount, summary: doc.summary });
}
index.sort((a, b) => a.level - b.level || a.slug.localeCompare(b.slug));
await writeFile(path.join(OUT, "reading-index.json"), JSON.stringify(index, null, 2));
console.log(`Bài đọc: ${index.length}`);

// ---- ngữ pháp ----
const gDir = path.join(CONTENT, "grammar");
const points = [];
for (const f of (await readdir(gDir)).filter((f) => f.endsWith(".json")).sort()) {
  const arr = JSON.parse(await readFile(path.join(gDir, f), "utf8"));
  for (const p of arr) {
    points.push({
      ...p,
      examples: p.examples.map((e) => ({ ...e, py: pinyinZh(e.zh) })),
      mistakes: (p.mistakes ?? []).map((m) => ({ ...m, wrongPy: pinyinZh(m.wrong), rightPy: pinyinZh(m.right) })),
    });
  }
}
await writeFile(path.join(OUT, "grammar.json"), JSON.stringify(points, null, 1));
const grammarIndex = points.map((p) => ({
  slug: p.slug,
  level: p.level,
  order: p.order,
  title: p.title,
  titleZh: p.titleZh,
  focus: p.focus,
  structures: p.structures,
}));
await writeFile(path.join(OUT, "grammar-index.json"), JSON.stringify(grammarIndex));
console.log(`Điểm ngữ pháp: ${points.length} (index ${(Buffer.byteLength(JSON.stringify(grammarIndex)) / 1024).toFixed(1)} KB)`);

// ---- giao tiếp theo tình huống ----
const dDir = path.join(CONTENT, "dialogues");
await mkdir(path.join(OUT, "dialogues"), { recursive: true });
const dIndex = [];
const strip = (o) => JSON.stringify(o, (k, v) => (v === undefined ? undefined : v));
for (const f of (await readdir(dDir)).filter((f) => f.endsWith(".json")).sort()) {
  const d = JSON.parse(await readFile(path.join(dDir, f), "utf8"));
  const withTokens = (x) => ({ ...x, py: pinyinZh(x.zh), tokens: segment(x.zh, d.level) });
  const inlinePy = (txt) => {
    const segs = txt.match(/\p{Script=Han}+/gu);
    return segs?.length ? segs.map((s) => pinyinZh(s)).join(" · ") : "";
  };
  const out = {
    ...d,
    phrases: d.phrases.map(withTokens),
    dialogue: { ...d.dialogue, lines: d.dialogue.lines.map(withTokens) },
    quiz: (d.quiz ?? []).map((q) => ({
      ...q,
      qPy: inlinePy(q.q),
      optionsPy: q.options.map((o) => inlinePy(o)),
    })),
    order_tasks: (d.order_tasks ?? []).map((item) => {
      const zh = typeof item === "string" ? item : item.zh;
      const vi = typeof item === "string" ? undefined : item.vi;
      return { zh, vi, tokens: segment(zh).filter((t) => t.py).map((t) => t.t) };
    }),
  };
  await writeFile(path.join(OUT, "dialogues", `${d.slug}.json`), strip(out));
  dIndex.push({ slug: d.slug, order: d.order, level: d.level, title: d.title, titleZh: d.titleZh, summary: d.summary, phraseCount: d.phrases.length, lineCount: d.dialogue.lines.length });
}
dIndex.sort((a, b) => a.order - b.order);
await writeFile(path.join(OUT, "dialogues-index.json"), JSON.stringify(dIndex, null, 2));
console.log(`Bài giao tiếp: ${dIndex.length}`);

// ---- dữ liệu gọn cho Thi thử (tải phía client) ----
const mock = { dialogues: [], passages: [] };
for (const d of dIndex) {
  const full = JSON.parse(await readFile(path.join(OUT, "dialogues", `${d.slug}.json`), "utf8"));
  mock.dialogues.push({ level: d.level, lines: full.dialogue.lines.map((l) => ({ role: l.role, zh: l.zh, vi: l.vi })) });
}
for (const r of index) {
  const full = JSON.parse(await readFile(path.join(OUT, "reading", `${r.slug}.json`), "utf8"));
  for (const p of full.paragraphs) if ([...p.zh].filter(isHan).length >= 12) mock.passages.push({ level: r.level, zh: p.zh, vi: p.vi });
}
await mkdir(path.resolve("public/data"), { recursive: true });
const readingSets = JSON.parse(await readFile(path.join(CONTENT, "mock-reading.json"), "utf8"));
mock.passages.push(...readingSets);
await writeFile(path.resolve("public/data/mock-src.json"), JSON.stringify(mock));
console.log(`Thi thử: ${mock.dialogues.length} hội thoại, ${mock.passages.length} đoạn văn`);
