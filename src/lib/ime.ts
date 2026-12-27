import type { DictEntry, Word } from "@/lib/types";
import { loadDictCore } from "@/lib/data";
import { numStringToMarks, stripTones } from "@/lib/pinyin";

export interface ImeCandidate {
  hanzi: string;
  pinyin: string;
  /** Số ký tự Latinh tính từ đầu chuỗi đang gõ sẽ được thay thế khi chọn ứng viên này */
  consumeLen: number;
}

export interface ImeQueryResult {
  raw: string;
  normalized: string;
  segmented: string;
  candidates: ImeCandidate[];
  telexDetected: boolean;
}

interface ImeEntry {
  hz: string;
  py: string;
  plain: string;
  initials: string;
  initialsRetro: string;
  sylCount: number;
  rank: number;
}

interface ImeDictCache {
  syllables: Set<string>;
  exact: Map<string, ImeEntry[]>;
  initials: Map<string, ImeEntry[]>;
  prefix2: Map<string, ImeEntry[]>;
}

// Nhóm từ & chữ đơn cốt lõi xuất hiện dày nhất trong giao tiếp hàng ngày để xếp đầu Trang 1
const TOP_WORDS = [
  "的", "了", "是", "我", "你", "在", "不", "他", "有", "这",
  "个", "们", "来", "去", "说", "她", "好", "很", "人", "那",
  "会", "要", "就", "吗", "和", "也", "都", "看", "想", "能",
  "上", "下", "大", "小", "中", "国", "学", "生", "时", "事",
  "十", "试", "市", "室", "师", "识", "实", "得", "地", "再",
  "做", "坐", "座", "作", "它", "呢", "吧", "没", "对", "多",
  "到", "里", "后", "前", "年", "月", "日", "天", "吃", "喝",
  "买", "卖", "写", "读", "听", "走", "跑", "住", "爱", "家",
  "你好", "谢谢", "不客气", "对不起", "没关系", "再见", "我们", "你们", "他们", "什么",
  "怎么", "怎么样", "多少", "哪里", "哪儿", "今天", "明天", "昨天", "现在", "时候",
  "时间", "中国", "北京", "上海", "越南", "学习", "学校", "学生", "老师", "朋友",
  "工作", "公司", "喜欢", "高兴", "认识", "可以", "因为", "所以", "虽然", "但是",
  "如果", "已经", "一起", "一点儿", "东西", "衣服", "米饭", "奶茶", "咖啡", "手机",
];

const TOP_RANK = new Map<string, number>(TOP_WORDS.map((w, idx) => [w, idx + 1]));

// Quy tắc âm tiết Pinyin cơ bản (dùng sẵn ngay cả trước khi dict-core nạp xong)
const INITIALS_RE = /^(zh|ch|sh|[bpmfdtnlgkhjqxzcsryw])/;
const VALID_FINALS = new Set([
  "a", "o", "e", "ai", "ei", "ao", "ou", "an", "en", "ang", "eng", "ong", "er",
  "i", "ia", "ie", "iao", "iu", "ian", "in", "iang", "ing", "iong",
  "u", "ua", "uo", "uai", "ui", "uan", "un", "uang", "ueng",
  "v", "ve", "ue", "van", "vn",
]);

function isLikelySyllable(s: string, dictSyls?: Set<string>): boolean {
  if (!s) return false;
  if (dictSyls?.has(s)) return true;
  if (s === "er" || s === "r" || s === "m" || s === "n" || s === "ng" || s === "yo" || s === "lo") return true;
  if (VALID_FINALS.has(s) && /^[aoe]/.test(s)) return true;
  const m = s.match(INITIALS_RE);
  if (!m) return false;
  const rest = s.slice(m[0].length);
  return VALID_FINALS.has(rest);
}

export function toImePlain(py: string): string {
  return stripTones(
    py
      .toLowerCase()
      .replace(/u:/g, "v")
      .replace(/[üǖǘǚǜ]/g, "v"),
  ).replace(/[^a-z]/g, "");
}

function syllableInitials(pyNumericOrMarked: string): { short: string; retro: string; count: number } {
  const parts = stripTones(
    pyNumericOrMarked
      .toLowerCase()
      .replace(/u:/g, "v")
      .replace(/[üǖǘǚǜ]/g, "v"),
  )
    .replace(/[0-9]/g, " ")
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-z]/g, ""))
    .filter(Boolean);

  if (parts.length < 2) return { short: "", retro: "", count: parts.length };
  const short = parts.map((p) => p[0]).join("");
  const retro = parts
    .map((p) => (p.startsWith("zh") || p.startsWith("ch") || p.startsWith("sh") ? p.slice(0, 2) : p[0]))
    .join("");
  return { short, retro, count: parts.length };
}

const TELEX_TONE_KEY: Record<string, string> = {
  "\u0301": "s", // sắc
  "\u0300": "f", // huyền
  "\u0309": "r", // hỏi
  "\u0303": "x", // ngã
  "\u0323": "j", // nặng
};

const TELEX_CIRCUMFLEX: Record<string, [string, string]> = {
  "\u0306": ["", "w"], // ă -> aw
  "\u0302": ["", ""],  // â/ê/ô -> nhân đôi nguyên âm
  "\u031b": ["", "w"], // ơ/ư -> ow/uw
};

/**
 * Khử nhầm dấu Tiếng Việt khi người học quên tắt Unikey Telex lúc gõ Pinyin ở chế độ 中.
 * Ví dụ: "ưo" -> "wo", "láohi" -> "laoshi", "màan" -> "mafan", "nả" -> "nar", "điian" -> "didian".
 */
export function unfoldVietnameseTelex(raw: string): { clean: string; candidates: string[]; telexDetected: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { clean: "", candidates: [], telexDetected: false };
  if (/^[a-zA-Z0-9']+$/i.test(trimmed) && !/[ăâđêôơưĂÂĐÊÔƠƯ]/u.test(trimmed)) {
    const plain = trimmed.toLowerCase().replace(/[0-9]/g, "");
    return { clean: plain, candidates: [plain], telexDetected: false };
  }

  let s = trimmed.toLowerCase();
  let hadD = false;
  if (s.includes("đ")) {
    hadD = true;
  }

  // Trường hợp kinh điển nhất: gõ "wo" khi bật Unikey Telex bị biến thành "ưo"
  s = s.replace(/(^|[^a-z])ưo/g, "$1wo");

  const nfd = s.normalize("NFD");
  let base = "";
  const tones: { posAfterAccented: number; key: string }[] = [];

  for (let i = 0; i < nfd.length; i++) {
    const ch = nfd[i];
    if (ch === "đ") {
      base += "d";
      continue;
    }
    if (TELEX_TONE_KEY[ch]) {
      tones.push({ posAfterAccented: base.length, key: TELEX_TONE_KEY[ch] });
      continue;
    }
    if (TELEX_CIRCUMFLEX[ch]) {
      const prev = base[base.length - 1] ?? "";
      if (ch === "\u0302" && /[aeo]/.test(prev)) base += prev;
      else base += "w";
      continue;
    }
    base += ch;
  }

  const variants = new Set<string>();
  const sanitize = (x: string) => x.replace(/[^a-z']/g, "");

  if (tones.length === 0) {
    variants.add(sanitize(base));
    if (hadD) {
      // "điian" (user gõ d-i-d-i-a-n -> Unikey biến d đầu thành đ): chèn lại 'd' sau nguyên âm đầu
      variants.add(sanitize(base.replace(/d([aeiouvy])/, "d$1d")));
      variants.add(sanitize(base.replace(/d/, "dd")));
    }
  } else {
    // Biến thể 1: đặt phím dấu (s/f/r/x/j) ngay sau cụm nguyên âm liền kề (vd: l-[áo]-hi -> laoshi)
    let vCluster = base;
    let shift1 = 0;
    for (const t of tones) {
      let pos = t.posAfterAccented + shift1;
      while (pos < vCluster.length && /[aeiouvy]/.test(vCluster[pos])) pos++;
      vCluster = vCluster.slice(0, pos) + t.key + vCluster.slice(pos);
      shift1 += t.key.length;
    }
    variants.add(sanitize(vCluster));

    // Biến thể 2: đặt phím dấu ngay sau nguyên âm mang dấu (vd: m-[à]an -> mafan)
    let vDirect = base;
    let shift2 = 0;
    for (const t of tones) {
      const pos = t.posAfterAccented + shift2;
      vDirect = vDirect.slice(0, pos) + t.key + vDirect.slice(pos);
      shift2 += t.key.length;
    }
    variants.add(sanitize(vDirect));

    // Biến thể 3: phím dấu gõ ở cuối âm tiết
    variants.add(sanitize(base + tones.map((t) => t.key).join("")));
  }

  const list = [...variants].filter(Boolean);
  return { clean: list[0] ?? sanitize(base), candidates: list, telexDetected: true };
}

/**
 * Tách chuỗi Pinyin viết liền thành từng âm tiết kèm vị trí ký tự gốc để hỗ trợ hiển thị "wo'ming'tian" và chốt từng từ (局部上屏).
 */
export function segmentPinyinWithSpans(
  rawAlpha: string,
  dictSyls?: Set<string>,
): { syllables: string[]; spans: [number, number][] } {
  const syllables: string[] = [];
  const spans: [number, number][] = [];
  const lower = rawAlpha.toLowerCase();
  let i = 0;

  while (i < lower.length) {
    if (lower[i] === "'") {
      i++;
      continue;
    }
    let chunkEnd = i;
    while (chunkEnd < lower.length && lower[chunkEnd] !== "'") chunkEnd++;
    const chunk = lower.slice(i, chunkEnd);

    // Quy hoạch động tách âm tiết tối ưu trên đoạn chữ cái liên tiếp
    const n = chunk.length;
    const bestCost = new Array<number>(n + 1).fill(Infinity);
    const nextLen = new Array<number>(n + 1).fill(1);
    bestCost[n] = 0;

    for (let p = n - 1; p >= 0; p--) {
      const maxL = Math.min(6, n - p);
      for (let len = maxL; len >= 1; len--) {
        const sub = chunk.slice(p, p + len);
        const valid = isLikelySyllable(sub, dictSyls);
        const isTrailingPartial = p + len === n && len <= 5 && INITIALS_RE.test(sub);
        const stepCost = valid ? 10 - len * 0.4 : isTrailingPartial ? 18 : 40 + len * 5;
        const total = stepCost + bestCost[p + len];
        if (total < bestCost[p]) {
          bestCost[p] = total;
          nextLen[p] = len;
        }
      }
    }

    let p = 0;
    while (p < n) {
      const len = nextLen[p];
      syllables.push(chunk.slice(p, p + len));
      spans.push([i + p, i + p + len]);
      p += len;
    }
    i = chunkEnd;
  }

  return { syllables, spans };
}

export function segmentPinyin(rawAlpha: string, dictSyls?: Set<string>): string[] {
  return segmentPinyinWithSpans(rawAlpha, dictSyls).syllables;
}

let cachePromise: Promise<ImeDictCache> | null = null;
let resolvedCache: ImeDictCache | null = null;

function buildImeCacheFromEntries(entries: DictEntry[]): ImeDictCache {
  const syllables = new Set<string>(["nv", "lv", "nve", "lve"]);
  const exact = new Map<string, ImeEntry[]>();
  const initials = new Map<string, ImeEntry[]>();
  const prefix2 = new Map<string, ImeEntry[]>();
  const bestByPair = new Map<string, ImeEntry>();

  for (let i = 0; i < entries.length; i++) {
    const [hz, , pnRaw, viRaw, lv] = entries[i];
    if (!hz) continue;
    const plain = toImePlain(pnRaw);
    if (!plain) continue;

    for (const part of pnRaw.toLowerCase().replace(/u:/g, "v").split(/\s+/)) {
      const s = part.replace(/[^a-z]/g, "");
      if (s) syllables.add(s);
    }

    const top = TOP_RANK.get(hz);
    const isVariant = viRaw.startsWith("biến thể") || (top === undefined && viRaw.startsWith("họ "));
    const levelRank = lv ? lv * 100 : 750;
    const rank = (top !== undefined ? top : 200 + levelRank + Math.min(80, [...hz].length * 8)) + (isVariant ? 900 : 0);

    const dedupKey = `${hz}|${plain}`;
    const prev = bestByPair.get(dedupKey);
    if (prev && prev.rank <= rank) continue;

    const init = syllableInitials(pnRaw);
    const item: ImeEntry = {
      hz,
      py: numStringToMarks(pnRaw.toLowerCase()),
      plain,
      initials: init.short,
      initialsRetro: init.retro,
      sylCount: init.count || 1,
      rank,
    };
    bestByPair.set(dedupKey, item);
  }

  for (const item of bestByPair.values()) {
    const { plain } = item;
    const exList = exact.get(plain);
    if (exList) exList.push(item);
    else exact.set(plain, [item]);

    if (item.initials.length >= 2) {
      const inList = initials.get(item.initials);
      if (inList) inList.push(item);
      else initials.set(item.initials, [item]);

      if (item.initialsRetro !== item.initials) {
        const rList = initials.get(item.initialsRetro);
        if (rList) rList.push(item);
        else initials.set(item.initialsRetro, [item]);
      }
    }

    if (plain.length >= 2) {
      const p2 = plain.slice(0, 2);
      const pList = prefix2.get(p2);
      if (pList) pList.push(item);
      else prefix2.set(p2, [item]);
    }
  }

  const byRank = (a: ImeEntry, b: ImeEntry) => a.rank - b.rank;
  for (const list of exact.values()) list.sort(byRank);
  for (const list of initials.values()) list.sort(byRank);
  for (const list of prefix2.values()) list.sort((a, b) => a.plain.length - b.plain.length || a.rank - b.rank);

  return { syllables, exact, initials, prefix2 };
}

/** Khởi động chỉ mục 30.000 từ thông dụng cho bộ gõ (tái sử dụng cache từ điển trung tâm) */
export function warmImeIndex(): Promise<ImeDictCache> {
  if (resolvedCache) return Promise.resolve(resolvedCache);
  if (!cachePromise) {
    // The IME needs only dictionary entries, never the Han-Viet character table.
    cachePromise = loadDictCore()
      .then((entries) => {
        resolvedCache = buildImeCacheFromEntries(entries);
        return resolvedCache;
      })
      .catch((err) => {
        cachePromise = null;
        throw err;
      });
  }
  return cachePromise;
}

/** Cho phép nạp trực tiếp danh sách mục từ (dùng trong unit test hoặc chế độ offline thuần) */
export function seedImeIndexForTest(entries: DictEntry[]): void {
  resolvedCache = buildImeCacheFromEntries(entries);
  cachePromise = Promise.resolve(resolvedCache);
}

/** Ghép cả cụm / cả câu từ mảng âm tiết đã tách (vd: ["wo","ming","tian","qu","bei","jing"] -> "我明天去北京") */
function composeGreedyPhrase(syllables: string[], cache: ImeDictCache): { hz: string; py: string } | null {
  if (syllables.length < 2) return null;
  let i = 0;
  let outHz = "";
  const outPy: string[] = [];

  while (i < syllables.length) {
    const maxSpan = Math.min(4, syllables.length - i);
    let matched: ImeEntry | null = null;
    let spanUsed = 1;

    for (let len = maxSpan; len >= 1; len--) {
      const key = syllables.slice(i, i + len).join("");
      const hits = cache.exact.get(key);
      if (hits?.length) {
        const best = len > 1 ? hits.find((h) => [...h.hz].length === len) ?? hits[0] : hits.find((h) => [...h.hz].length === 1) ?? hits[0];
        matched = best;
        spanUsed = len;
        break;
      }
    }

    if (!matched) return null;
    outHz += matched.hz;
    outPy.push(matched.py);
    i += spanUsed;
  }

  return outHz ? { hz: outHz, py: outPy.join(" ") } : null;
}

export interface QueryImeOptions {
  pool?: Word[];
  presetCandidates?: string[];
  targetWord?: Word;
  limit?: number;
}

/**
 * Truy vấn danh sách ứng viên chữ Hán chuẩn thao tác người bản xứ:
 * 1. Từ khớp trọn vẹn hoặc ghép cả câu (整句输入)
 * 2. Từ đồng âm bài học / đề thi (presetCandidates + pool)
 * 3. Chốt từng từ đầu (局部上屏 - Partial Commit)
 * 4. Gõ tắt chữ cái đầu (简拼: nh -> 你好, xx -> 学习)
 */
export function queryIme(rawInput: string, opts: QueryImeOptions = {}): ImeQueryResult {
  const limit = opts.limit ?? 50;
  const raw = rawInput;
  if (!raw.trim()) {
    return { raw, normalized: "", segmented: "", candidates: [], telexDetected: false };
  }

  const telex = unfoldVietnameseTelex(raw);
  const queryKeys = telex.candidates.length ? telex.candidates : [toImePlain(raw)];
  const primaryAlpha = queryKeys[0] ?? "";
  const primaryClean = primaryAlpha.replace(/'/g, "");

  if (!primaryClean) {
    return { raw, normalized: "", segmented: "", candidates: [], telexDetected: telex.telexDetected };
  }

  const segInfo = segmentPinyinWithSpans(primaryAlpha, resolvedCache?.syllables);
  const segmented = segInfo.syllables.join("'");

  // Nếu người dùng gõ trực tiếp không qua Telex, consumeLen bám chính xác theo số ký tự gốc trong ô nhập
  const fullConsumeLen = raw.length;
  const out: ImeCandidate[] = [];
  const seen = new Set<string>();
  const push = (hanzi: string, pinyin: string, consumeLen: number) => {
    if (!hanzi || seen.has(hanzi) || out.length >= limit) return;
    seen.add(hanzi);
    out.push({ hanzi, pinyin, consumeLen });
  };

  // 0. Ưu tiên đề thi / bài học nếu khớp từ mục tiêu (chỉ giữ ứng viên preset thực sự khớp Pinyin đang gõ — tránh chèn từ nhiễu Đồng chí khi gõ fanzui)
  if (opts.targetWord && opts.presetCandidates?.length) {
    const targetPlain = toImePlain(opts.targetWord.py);
    const minTrigger = Math.min(targetPlain.length, [...opts.targetWord.hz].length >= 2 ? 3 : 2);
    const matchesTarget = queryKeys.some((k) => {
      const c = k.replace(/'/g, "");
      return c === targetPlain || (c.length >= minTrigger && targetPlain.startsWith(c));
    });
    if (matchesTarget) {
      for (const hz of opts.presetCandidates) {
        if (hz === opts.targetWord.hz) {
          push(hz, opts.targetWord.py, fullConsumeLen);
          continue;
        }
        const matchWord = opts.pool?.find((w) => w.hz === hz);
        const matchPlain = matchWord ? toImePlain(matchWord.py) : "";
        if (matchPlain && queryKeys.some((k) => { const c = k.replace(/'/g, ""); return matchPlain === c || (c.length >= 2 && matchPlain.startsWith(c)); })) {
          push(hz, matchWord?.py ?? "", fullConsumeLen);
        }
      }
    }
  }

  // 1. Khớp chính xác trên tất cả biến thể (bao gồm cả biến thể khử dấu Unikey Telex)
  const poolEntries: ImeEntry[] = (opts.pool ?? []).map((w, idx) => {
    const init = syllableInitials(w.pn || w.py);
    return {
      hz: w.hz,
      py: w.py,
      plain: toImePlain(w.py),
      initials: init.short,
      initialsRetro: init.retro,
      sylCount: init.count || 1,
      rank: (TOP_RANK.get(w.hz) ?? 50) + idx * 0.01,
    };
  });

  for (const keyVariant of queryKeys) {
    const cleanKey = keyVariant.replace(/'/g, "");
    if (!cleanKey) continue;

    // 1a. Khớp chính xác trong kho từ điển 30k + pool
    const exactDict = resolvedCache?.exact.get(cleanKey) ?? [];
    const exactPool = poolEntries.filter((e) => e.plain === cleanKey);
    const mergedExact = [...exactDict, ...exactPool].sort((a, b) => a.rank - b.rank);
    for (const e of mergedExact) {
      push(e.hz, e.py, fullConsumeLen);
    }

    // 1b. Ghép cả câu nhiều từ (整句输入, vd: womingtianqubeijing -> 我明天去北京)
    const TOP_COMPOSED_PHRASES: Record<string, { hz: string; py: string }> = {
      woshi: { hz: "我是", py: "wǒ shì" },
      nishi: { hz: "你是", py: "nǐ shì" },
      tashi: { hz: "他是", py: "tā shì" },
      woyou: { hz: "我有", py: "wǒ yǒu" },
      wozai: { hz: "我在", py: "wǒ zài" },
      woqu: { hz: "我去", py: "wǒ qù" },
      woyao: { hz: "我要", py: "wǒ yào" },
      woxiang: { hz: "我想", py: "wǒ xiǎng" },
      wode: { hz: "我的", py: "wǒ de" },
      nide: { hz: "你的", py: "nǐ de" },
      tade: { hz: "他的", py: "tā de" },
    };
    const topPhrase = TOP_COMPOSED_PHRASES[cleanKey];
    if (topPhrase && !seen.has(topPhrase.hz)) {
      seen.add(topPhrase.hz);
      out.unshift({ hanzi: topPhrase.hz, pinyin: topPhrase.py, consumeLen: fullConsumeLen });
    }
    if (resolvedCache) {
      const vSeg = segmentPinyinWithSpans(keyVariant, resolvedCache.syllables);
      if (vSeg.syllables.length >= 2) {
        const composed = composeGreedyPhrase(vSeg.syllables, resolvedCache);
        if (composed && !seen.has(composed.hz)) {
          const cand: ImeCandidate = { hanzi: composed.hz, pinyin: composed.py, consumeLen: fullConsumeLen };
          seen.add(composed.hz);
          if (mergedExact.length === 0) out.unshift(cand);
          else out.splice(Math.min(1, out.length), 0, cand);
        }
      }
    }

    // 1c. Gõ tắt chữ cái đầu (简拼: nh -> 你好, xx -> 谢谢/学习, dbq -> 对不起)
    if (cleanKey.length >= 2) {
      const initDict = resolvedCache?.initials.get(cleanKey) ?? [];
      const initPool = poolEntries.filter((e) => e.initials === cleanKey || e.initialsRetro === cleanKey);
      for (const e of [...initDict, ...initPool].sort((a, b) => a.rank - b.rank)) {
        push(e.hz, e.py, fullConsumeLen);
      }
    }
  }

  // 2. Chốt từng phần đầu (局部上屏 - Partial Prefix Commit): khi gõ cả câu dài, gợi ý thêm từ đầu tiên để người dùng chọn từng bước nếu muốn
  if (resolvedCache && segInfo.syllables.length >= 2 && !telex.telexDetected) {
    for (let span = Math.min(3, segInfo.syllables.length - 1); span >= 1; span--) {
      const subKey = segInfo.syllables.slice(0, span).join("");
      const subEnd = segInfo.spans[span - 1]?.[1] ?? subKey.length;
      const hits = resolvedCache.exact.get(subKey) ?? [];
      for (const h of hits.slice(0, span === 1 ? 6 : 3)) {
        push(h.hz, h.py, Math.min(fullConsumeLen, subEnd));
      }
    }
  }

  // 3. Gợi ý tiền tố khi đang gõ dở âm tiết (vd: "xuéx" -> "xuex" -> 学习, 学校)
  for (const keyVariant of queryKeys) {
    const cleanKey = keyVariant.replace(/'/g, "");
    if (cleanKey.length < 2) {
      // Với 1 chữ cái đơn (vd: "w", "n"), chỉ gợi ý chữ đơn thông dụng, không lộ từ ghép nhiều chữ trong bài kiểm tra
      for (const e of poolEntries) {
        if ([...e.hz].length === 1 && e.plain.startsWith(cleanKey)) push(e.hz, e.py, fullConsumeLen);
      }
      if (resolvedCache) {
        for (const w of TOP_WORDS) {
          if (out.length >= limit) break;
          // tìm nhanh các chữ TOP_WORDS khớp chữ cái đầu
          for (const [k, arr] of resolvedCache.exact) {
            if (k.startsWith(cleanKey) && arr[0]?.hz === w) {
              push(arr[0].hz, arr[0].py, fullConsumeLen);
              break;
            }
          }
        }
      }
      continue;
    }

    const p2 = cleanKey.slice(0, 2);
    const bucket = resolvedCache?.prefix2.get(p2) ?? [];
    for (const e of bucket) {
      if (out.length >= limit) break;
      if (e.plain.startsWith(cleanKey)) push(e.hz, e.py, fullConsumeLen);
    }
    for (const e of poolEntries) {
      if (out.length >= limit) break;
      if (e.plain.startsWith(cleanKey)) push(e.hz, e.py, fullConsumeLen);
    }
  }

  return {
    raw,
    normalized: primaryClean,
    segmented,
    candidates: out.slice(0, limit),
    telexDetected: telex.telexDetected,
  };
}

const ZH_PUNCT_MAP: Record<string, string> = {
  ".": "。",
  ",": "，",
  "?": "？",
  "!": "！",
  ":": "：",
  ";": "；",
  "\\": "、",
};

/**
 * Đổi dấu câu bàn phím Latinh sang dấu câu toàn giác chuẩn tiếng Trung khi ở chế độ 中.
 * Không đổi dấu "." / "," / ":" nếu đứng ngay sau chữ số (vd: "3.5", "10:30").
 */
export function mapChinesePunctuation(key: string, prevChar = ""): string | null {
  const mapped = ZH_PUNCT_MAP[key];
  if (!mapped) return null;
  if ((key === "." || key === "," || key === ":") && /[0-9]/.test(prevChar)) return null;
  return mapped;
}

/** Tách đoạn Pinyin đang gõ dở ngay phía trước con trỏ trên ô nhập 1 dòng */
export function extractTrailingPinyinAtCursor(
  text: string,
  cursorPos: number,
): { start: number; end: number; token: string } | null {
  const before = text.slice(0, cursorPos);
  // Bắt chuỗi chữ cái Latinh (bao gồm cả ký tự có dấu tiếng Việt nếu người học bật nhầm Unikey, và số thanh 1-5 nếu dán nhanh)
  const m = before.match(/([a-zA-Z'ăâđêôơưĂÂĐÊÔƠƯÀ-ỹ]+[1-5]?)$/u);
  if (!m) return null;
  const token = m[1];
  return {
    start: cursorPos - token.length,
    end: cursorPos,
    token,
  };
}

/** Tự động chốt đoạn Pinyin còn đang gõ dở ở cuối câu thành ứng viên số 1 (khi người dùng bấm thẳng nút Gửi/Kiểm tra) */
export function commitTrailingPinyin(text: string, opts: QueryImeOptions = {}): string {
  const trailing = extractTrailingPinyinAtCursor(text, text.length);
  if (!trailing) return text;
  const res = queryIme(trailing.token, { ...opts, limit: 5 });
  const top = res.candidates[0];
  if (!top) return text;
  return (
    text.slice(0, trailing.start) +
    top.hanzi +
    text.slice(trailing.start + Math.min(trailing.token.length, top.consumeLen))
  );
}
