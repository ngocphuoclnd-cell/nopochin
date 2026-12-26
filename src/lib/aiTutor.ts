// Mô-đun Trợ lý AI NopoChin: định nghĩa kiểu dữ liệu, quản lý khóa BYOK cục bộ (chỉ lưu localStorage trên máy người học)
// và bộ chấm Offline (đặt câu, nhập vai, biên dịch Việt ↔ Trung, viết luận HSK 4–9 & tóm tắt HSK 6 缩写).

export type PinyinFn = (text: string) => string;

let cachedPinyinFn: PinyinFn | null = null;
/** Nạp lười pinyin-pro (~240 KB) chỉ khi cần dựng Pinyin ở nhánh fallback Offline phía trình duyệt */
export async function loadPinyinFn(): Promise<PinyinFn> {
  if (cachedPinyinFn) return cachedPinyinFn;
  const mod = await import("pinyin-pro");
  cachedPinyinFn = mod.pinyin;
  return cachedPinyinFn;
}

export interface SentenceCheckInput {
  sentence: string;
  target?: string;      // từ vựng hoặc cấu trúc mục tiêu, vd: "把", "既然…就…"
  grammarTitle?: string;
  level?: number;       // 1..7 (7 = HSK 7-9)
}

export interface SentenceCheckOutput {
  source: "gemini" | "offline";
  modelUsed?: string;
  score: number;        // 0..100
  isNatural: boolean;
  correctedZh: string;
  correctedPy: string;
  meaningVi: string;
  praiseVi: string;
  vietnameseTrapVi?: string;
  alternativeZh?: string;
  alternativePy?: string;
  quotaRemaining?: number;
  noteVi?: string;
}

export interface RoleplayTurn {
  role: "user" | "assistant";
  zh: string;
  py?: string;
  vi?: string;
  correctionVi?: string;
}

export interface RoleplayInput {
  scenarioId: string;
  scenarioTitle: string;
  aiPersona: string;
  level: number;
  history: { role: "user" | "assistant"; zh: string }[];
  userMessage: string;
}

export interface RoleplayOutput {
  source: "gemini" | "offline";
  replyZh: string;
  replyPy: string;
  replyVi: string;
  correctionZh?: string;
  correctionVi?: string;
  quotaRemaining?: number;
  noteVi?: string;
}

export type TranslationDirection = "vi2zh" | "zh2vi";

export interface TranslationPrompt {
  id: string;
  level: number; // 3..7
  direction: TranslationDirection;
  domain: string;
  sourceText: string;
  referenceTarget: string;
  keywords: string[];
  hintVi: string;
}

export interface TranslationInput {
  direction: TranslationDirection;
  sourceText: string;
  userTranslation: string;
  referenceTarget?: string;
  keywords?: string[];
  level?: number;
}

export interface TranslationOutput {
  source: "gemini" | "offline";
  modelUsed?: string;
  score: number;
  accuracy: number;
  fluency: number;
  register: number;
  referenceTarget: string;
  referencePy?: string;
  feedbackVi: string;
  notesVi: string[];
  upgradedTerms?: { from: string; to: string; noteVi: string }[];
  quotaRemaining?: number;
  noteVi?: string;
}

export type EssayTaskType = "hsk45_para" | "hsk6_summary" | "hsk79_essay";

export interface EssayPrompt {
  id: string;
  taskType: EssayTaskType;
  level: number; // 4..7
  title: string;
  promptVi: string;
  minChars: number;
  maxChars: number;
  keywords: string[];
  sourcePassage?: string; // Dùng cho bài đọc-tóm tắt HSK 6 (缩写)
  outlineVi: string[];
}

export interface EssayInput {
  taskType: EssayTaskType;
  title: string;
  promptVi: string;
  essay: string;
  sourcePassage?: string;
  keywords?: string[];
  minChars?: number;
  maxChars?: number;
  level?: number;
}

export interface EssayOutput {
  source: "gemini" | "offline";
  modelUsed?: string;
  score: number;
  content: number;
  grammar: number;
  vocabulary: number;
  coherence: number;
  hanCharCount: number;
  verbatimOverlapPct?: number;
  connectorsUsed: string[];
  feedbackVi: string;
  strengthsVi: string[];
  issuesVi: string[];
  polishedZh?: string;
  writtenUpgrades?: { spoken: string; written: string; noteVi: string }[];
  quotaRemaining?: number;
  noteVi?: string;
}

export const BYOK_STORAGE_KEY = "nopochin-byok-gemini";

export const WRITTEN_CONNECTORS: string[] = [
  "因此", "然而", "此外", "综上所述", "与此同时", "不可否认", "总而言之",
  "换言之", "不仅如此", "鉴于", "由此可见", "一方面", "另一方面", "尽管如此",
  "从而", "进而", "归根结底", "值得注意的是", "固然", "毋庸置疑", "显而易见",
  "简而言之", "其次", "首先", "最后", "不过", "但是", "所以", "而且",
];

export const HIGH_REGISTER_CONNECTORS = new Set([
  "因此", "然而", "此外", "综上所述", "与此同时", "不可否认", "总而言之",
  "换言之", "不仅如此", "鉴于", "由此可见", "一方面", "另一方面", "尽管如此",
  "从而", "进而", "归根结底", "值得注意的是", "固然", "毋庸置疑", "显而易见", "简而言之",
]);

export function countHanChars(text: string): number {
  return [...text].filter((c) => /\p{Script=Han}/u.test(c)).length;
}

export function countWrittenConnectors(text: string): string[] {
  return WRITTEN_CONNECTORS.filter((c) => text.includes(c));
}

/**
 * Đo tỷ lệ chép nguyên văn (character 4-gram overlap) giữa bài tóm tắt HSK 6 (缩写) và văn bản gốc.
 * Chỉ tính các ký tự chữ Hán liên tiếp để tránh nhiễu dấu câu/khoảng trắng.
 */
export function computeVerbatimOverlapPct(essay: string, source: string): number {
  const cleanEssay = [...essay].filter((c) => /\p{Script=Han}/u.test(c)).join("");
  const cleanSource = [...source].filter((c) => /\p{Script=Han}/u.test(c)).join("");
  if (cleanEssay.length < 8 || cleanSource.length < 8) return 0;

  const n = 4;
  const sourceGrams = new Set<string>();
  for (let i = 0; i <= cleanSource.length - n; i++) {
    sourceGrams.add(cleanSource.slice(i, i + n));
  }

  let matched = 0;
  const total = cleanEssay.length - n + 1;
  for (let i = 0; i < total; i++) {
    if (sourceGrams.has(cleanEssay.slice(i, i + n))) matched++;
  }
  return Math.round((matched / Math.max(1, total)) * 100);
}

export function getLocalGeminiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(BYOK_STORAGE_KEY)?.trim() ?? "";
  } catch {
    return "";
  }
}

export function setLocalGeminiKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    const clean = key.trim();
    if (clean) window.localStorage.setItem(BYOK_STORAGE_KEY, clean);
    else window.localStorage.removeItem(BYOK_STORAGE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

/** Tách các từ khóa chữ Hán bắt buộc từ công thức/mục tiêu (vd: "既然…就…" -> ["既然", "就"]) */
export function extractRequiredTokens(target?: string): string[] {
  if (!target) return [];
  const segments = target.split(/[…\.]{1,3}|—|->/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const seg of segments) {
    const alts = seg.split(/[\/|]/).flatMap((part) => part.match(/\p{Script=Han}+/gu) ?? []);
    if (alts.length === 1) out.push(alts[0]);
  }
  return out;
}

/**
 * Chấm cấu trúc câu tiếng Trung tức thì (Offline 100%):
 * Phát hiện các lỗi giao thoa Việt -> Trung phổ biến nhất khi mất mạng hoặc chưa có khóa API.
 */
export function checkSentenceOffline(input: SentenceCheckInput, pyFn?: PinyinFn): SentenceCheckOutput {
  const toPy = pyFn ?? cachedPinyinFn ?? (() => "");
  const raw = input.sentence.trim();
  const hanChars = [...raw].filter((c) => /\p{Script=Han}/u.test(c));
  if (hanChars.length < 2) {
    return {
      source: "offline",
      score: 15,
      isNatural: false,
      correctedZh: raw || "请写一个汉语句子。",
      correctedPy: toPy(raw || "请写一个汉语句子。"),
      meaningVi: "Câu quá ngắn hoặc chưa có chữ Hán.",
      praiseVi: "Hãy thử viết ít nhất một cụm hoặc câu hoàn chỉnh bằng chữ Hán nhé!",
      vietnameseTrapVi: "Bạn có thể dùng thanh bộ gõ Pinyin hoặc nói vào micro để nhập chữ Hán.",
    };
  }

  let score = 88;
  const traps: string[] = [];
  let fixed = raw;

  if (!/[。！？!?]$/.test(fixed)) {
    fixed += "。";
    score -= 4;
  }

  if (input.target) {
    const groups = input.target
      .split(/[…\.]{1,3}/)
      .map((seg) => seg.split(/[\/|]/).flatMap((p) => p.match(/\p{Script=Han}+/gu) ?? []))
      .filter((g) => g.length > 0);

    let lastPos = -1;
    for (const grp of groups) {
      const found = grp.find((tk) => raw.includes(tk));
      if (!found) {
        score -= 24;
        traps.push(`Câu chưa sử dụng thành phần bắt buộc “${grp.join(" / ")}” của mục tiêu đang luyện.`);
      } else {
        const pos = raw.indexOf(found);
        if (pos < lastPos) {
          score -= 18;
          traps.push(`Thứ tự các từ khóa trong cấu trúc “${input.target}” đang bị đảo ngược.`);
        }
        lastPos = pos;
      }
    }
  }

  if (raw.includes("不有")) {
    score -= 25;
    fixed = fixed.replace(/不有/g, "没有");
    traps.push("Động từ 有 (có) luôn phủ định bằng 没有, tuyệt đối không dùng 不有.");
  }

  const shiAdj = /(我|你|他|她|它|我们|你们|他们|这|那)是(很|非常|太)?(忙|累|好|高|大|小|漂亮|高兴|贵|便宜|好吃|冷|热)/u;
  if (shiAdj.test(raw) && !raw.includes("的")) {
    score -= 20;
    fixed = fixed.replace(shiAdj, (_m, subj, adv, adj) => `${subj}${adv || "很"}${adj}`);
    traps.push("Lỗi dịch từng chữ Việt → Trung: Trước tính từ miêu tả không dùng 是 (“là”), hãy dùng 很 + Tính từ (vd: 我很忙).");
  }

  const timeEnd = /^(.{2,})(昨天|今天|明天|每天|现在|早上|上午|下午|晚上|下个星期|上个月)[。！？.!?]*$/u;
  const mTime = raw.match(timeEnd);
  if (mTime && !/(是|在|到|有)$/.test(mTime[1])) {
    score -= 22;
    const timeWord = mTime[2];
    const body = mTime[1];
    const pronounMatch = body.match(/^(我|你|他|她|我们|你们|他们)/u);
    if (pronounMatch) {
      const p = pronounMatch[1];
      fixed = `${p}${timeWord}${body.slice(p.length)}。`;
    }
    traps.push(`Lỗi trật tự câu Việt → Trung: Từ chỉ thời gian “${timeWord}” phải đặt TRƯỚC động từ (ngay sau hoặc trước chủ ngữ), không đặt cuối câu như tiếng Việt.`);
  }

  if (raw.includes("把") && /把.+[\u4e00-\u9fff][。！？.!?]*$/u.test(raw) && !/(了|着|完|好|掉|走|来|去|住|开|上|下|进|出|到|在|给|成|干净|清楚)[。！？.!?]*$/u.test(raw)) {
    score -= 18;
    traps.push("Trong câu chữ 把, sau động từ bắt buộc phải có thành phần xử lý kết quả (như 了, 完, 好, 在…, 给…), không để động từ đứng trơ trọi cuối câu.");
  }

  // Lỗi dịch từng chữ Việt -> Trung: "帮助我很多" / "帮我很多"
  if (/帮(?:助)?(?:我|你|他|她|我们)很多/u.test(raw)) {
    score -= 16;
    fixed = fixed.replace(/帮(?:助)?(我|你|他|她|我们)很多/gu, "给了$1很大帮助");
    traps.push("Lỗi dịch sát Việt → Trung (“giúp tôi rất nhiều”): Tiếng Trung tự nhiên nói “给了我很大帮助” hoặc “帮了我很多忙”, không nói “帮助我很多”.");
  }

  score = Math.max(20, Math.min(96, score));
  const isNatural = score >= 80 && traps.length === 0;

  return {
    source: "offline",
    score,
    isNatural,
    correctedZh: fixed,
    correctedPy: toPy(fixed),
    meaningVi: isNatural
      ? "Cấu trúc câu hợp lệ và khớp với mục tiêu luyện tập."
      : "Đã rà soát khung ngữ pháp & các bẫy dịch Việt – Trung phổ biến.",
    praiseVi: isNatural
      ? "Tốt lắm! Bạn đã dùng đúng từ khóa mục tiêu và không mắc các bẫy trật tự câu cơ bản."
      : "Câu của bạn đã có ý rõ ràng — xem gợi ý chỉnh trật tự/cấu trúc bên dưới để chuẩn tiếng Trung hơn nhé.",
    vietnameseTrapVi: traps.length ? traps.join(" ") : undefined,
    noteVi: "Đang chấm nhanh bằng bộ quy tắc ngữ pháp Offline. Khi kết nối khóa Gemini AI, bạn sẽ được chấm thêm sắc thái tự nhiên và gợi ý cách diễn đạt bản xứ.",
  };
}

export const ROLEPLAY_SCENARIOS = [
  {
    id: "tra-sua",
    title: "Gọi trà sữa & chọn mức đường đá",
    level: 1,
    aiPersona: "Nhân viên quán trà sữa thân thiện tại Thượng Hải",
    openingZh: "你好！欢迎光临，请问你想喝点儿什么？",
    openingPy: "nǐ hǎo ! huān yíng guāng lín , qǐng wèn nǐ xiǎng hē diǎnr shén me ?",
    openingVi: "Xin chào! Chào mừng quý khách, bạn muốn uống gì ạ?",
  },
  {
    id: "ket-ban",
    title: "Làm quen bạn mới Trung Quốc",
    level: 2,
    aiPersona: "Sinh viên đại học Bắc Kinh tên Tiểu Minh (小明)",
    openingZh: "你好！我叫小明。你是哪国人？你学汉语多久了？",
    openingPy: "nǐ hǎo ! wǒ jiào xiǎo míng . nǐ shì nǎ guó rén ? nǐ xué hàn yǔ duō jiǔ le ?",
    openingVi: "Chào bạn! Mình tên Tiểu Minh. Bạn là người nước nào, học tiếng Trung bao lâu rồi?",
  },
  {
    id: "thue-nha",
    title: "Hỏi thuê căn hộ & thương lượng tiền cọc",
    level: 3,
    aiPersona: "Chủ nhà cho thuê căn hộ gần ga tàu điện ngầm",
    openingZh: "你好，这套房子离地铁站只有五分钟。你想租多长时间？",
    openingPy: "nǐ hǎo , zhè tào fáng zi lí dì tiě zhàn zhǐ yǒu wǔ fēn zhōng . nǐ xiǎng zū duō cháng shí jiān ?",
    openingVi: "Chào bạn, căn này cách ga tàu điện ngầm chỉ 5 phút thôi. Bạn định thuê bao lâu?",
  },
  {
    id: "taobao-1688",
    title: "Hỏi nguồn hàng sỉ & mặc cả trên 1688",
    level: 4,
    aiPersona: "Chủ xưởng sản xuất tại Quảng Châu trên sàn 1688",
    openingZh: "亲，你好！这款产品我们是源头工厂，请问你要订多少件？",
    openingPy: "qīn , nǐ hǎo ! zhè kuǎn chǎn pǐn wǒ men shì yuán tóu gōng chǎng , qǐng wèn nǐ yào dìng duō shǎo jiàn ?",
    openingVi: "Chào bạn nhé! Mẫu này bên mình là xưởng gốc luôn, xin hỏi bạn muốn đặt bao nhiêu chiếc?",
  },
  {
    id: "phong-van",
    title: "Phỏng vấn ứng tuyển công ty Trung Quốc",
    level: 4,
    aiPersona: "Trưởng phòng Nhân sự (HR) công ty thương mại Trung Quốc tại Việt Nam",
    openingZh: "你好，请先用汉语简单介绍一下你自己和以前的工作经验吧。",
    openingPy: "nǐ hǎo , qǐng xiān yòng hàn yǔ jiǎn dān jiè shào yí xià nǐ zì jǐ hé yǐ qián de gōng zuò jīng yàn ba .",
    openingVi: "Chào bạn, trước tiên mời bạn giới thiệu ngắn gọn bằng tiếng Trung về bản thân và kinh nghiệm làm việc trước đây nhé.",
  },
  {
    id: "dam-phan",
    title: "Đàm phán tiến độ giao hàng & điều khoản hợp đồng",
    level: 5,
    aiPersona: "Giám đốc kinh doanh đối tác xuất nhập khẩu Thâm Quyến",
    openingZh: "林总您好，关于这批货的交货期和付款方式，我们今天进一步确认一下吧。",
    openingPy: "lín zǒng nín hǎo , guān yú zhè pī huò de jiāo huò qī hé fù kuǎn fāng shì , wǒ men jīn tiān jìn yí bù què rèn yí xià ba .",
    openingVi: "Chào Giám đốc Lâm, về thời hạn giao lô hàng này và phương thức thanh toán, hôm nay chúng ta xác nhận kỹ hơn nhé.",
  },
  {
    id: "tranh-chap-hop-dong",
    title: "Xử lý khiếu nại lô hàng lỗi & đàm phán bồi thường",
    level: 6,
    aiPersona: "Trưởng phòng Pháp chế & Quản lý chất lượng của nhà cung cấp linh kiện điện tử tại Tô Châu",
    openingZh: "您好，我们刚刚收到了贵司发来的质检报告。针对这批货物的包装破损问题，请问贵司希望如何协商处理？",
    openingPy: "nín hǎo , wǒ men gāng gāng shōu dào le guì sī fā lái de zhì jiǎn bào gào . zhēn duì zhè pī huò wù de bāo zhuāng pò sǔn wèn tí , qǐng wèn guì sī xī wàng rú hé xié shāng chǔ lǐ ?",
    openingVi: "Xin chào, bên tôi vừa nhận được báo cáo kiểm định chất lượng của quý công ty. Đối với vấn đề hư hỏng bao bì lô hàng này, quý công ty mong muốn thương lượng giải quyết ra sao?",
  },
  {
    id: "tranh-bien-ai",
    title: "Tranh biện học thuật: AI tạo sinh & thị trường lao động",
    level: 7,
    aiPersona: "Giáo sư kinh tế số tại Đại học Thanh Hoa, lập luận sắc bén theo văn phong học thuật C1–C2",
    openingZh: "关于生成式人工智能对就业市场的冲击，有人认为它会大规模替代人类岗位，也有人主张它只是重塑分工结构。您更倾向于哪种观点？",
    openingPy: "guān yú shēng chéng shì rén gōng zhì néng duì jiù yè shì chǎng de chōng jī , yǒu rén rèn wéi tā huì dà guī mó tì dài rén lèi gǎng wèi , yě yǒu rén zhǔ zhāng tā zhǐ shì chóng sù fēn gōng jié gòu . nín gèng qīng xiàng yú nǎ zhǒng guān diǎn ?",
    openingVi: "Về tác động của AI tạo sinh lên thị trường việc làm, có người cho rằng nó sẽ thay thế hàng loạt vị trí của con người, cũng có người nhận định nó chỉ tái định hình cơ cấu phân công lao động. Bạn nghiêng về quan điểm nào hơn?",
  },
  {
    id: "phien-dich-hop-cap-cao",
    title: "Họp điều hành song phương & báo cáo chiến lược quý",
    level: 7,
    aiPersona: "Phó Tổng Giám đốc phụ trách thị trường Đông Nam Á của tập đoàn công nghệ Hàng Châu",
    openingZh: "各位好，本季度我们在东南亚市场的增速略低于预期，主要是供应链本地化进度滞后。请您汇报一下越南区的应对方案及预算评估。",
    openingPy: "gè wèi hǎo , běn jì dù wǒ men zài dōng nán yà shì chǎng de zēng sù lüè dī yú yù qī , zhǔ yào shì gōng yìng liàn běn dì huà jìn dù zhì hòu . qǐng nín huì bào yí xià yuè nán qū de yìng duì fāng àn jí yù suàn píng gū .",
    openingVi: "Chào mọi người, quý này tốc độ tăng trưởng của chúng ta tại Đông Nam Á hơi thấp hơn kỳ vọng, chủ yếu do tiến độ nội địa hóa chuỗi cung ứng bị chậm. Mời bạn báo cáo phương án ứng phó tại khu vực Việt Nam và đánh giá ngân sách.",
  },
];

export function replyRoleplayOffline(input: RoleplayInput, pyFn?: PinyinFn): RoleplayOutput {
  const toPy = pyFn ?? cachedPinyinFn ?? (() => "");
  const check = checkSentenceOffline({ sentence: input.userMessage, level: input.level }, toPy);
  const advanced = input.level >= 6;
  const followUps = advanced
    ? [
        {
          zh: "您的分析很有条理。不过，如果从长期成本与合规风险的角度来看，您认为该如何进一步优化这一方案？",
          vi: "Phân tích của bạn rất mạch lạc. Tuy nhiên, xét từ góc độ chi phí dài hạn và rủi ro tuân thủ, bạn cho rằng nên tối ưu phương án này thêm ra sao?",
        },
        {
          zh: "我基本认同您的核心论点，但能否举一个具体案例来佐证这一判断，并说明潜在的局限性？",
          vi: "Tôi cơ bản đồng tình với luận điểm cốt lõi của bạn, nhưng bạn có thể nêu một ví dụ cụ thể để chứng minh nhận định này và chỉ ra hạn chế tiềm ẩn không?",
        },
        {
          zh: "明白了，这一提议具备可行性。接下来我们可以重点敲定时间节点、责任划分以及验收标准，您有什么补充意见？",
          vi: "Đã rõ, đề xuất này có tính khả thi. Tiếp theo chúng ta có thể chốt trọng tâm về mốc thời gian, phân công trách nhiệm và tiêu chuẩn nghiệm thu, bạn có ý kiến bổ sung nào không?",
        },
      ]
    : [
        { zh: "明白了！那你还有别的要求或者问题吗？", vi: "Mình hiểu rồi! Vậy bạn còn yêu cầu hay câu hỏi nào khác không?" },
        { zh: "没问题，我们可以按照你说的来安排。你觉得怎么样？", vi: "Không vấn đề gì, bên mình có thể sắp xếp theo ý bạn. Bạn thấy thế nào?" },
        { zh: "好的，你的汉语说得很清楚！接下来你想了解哪方面？", vi: "Được nhé, tiếng Trung của bạn nói rất rõ ràng! Tiếp theo bạn muốn tìm hiểu mặt nào?" },
      ];
  const pick = followUps[input.history.length % followUps.length];
  return {
    source: "offline",
    replyZh: pick.zh,
    replyPy: toPy(pick.zh),
    replyVi: pick.vi,
    correctionZh: check.isNatural ? undefined : check.correctedZh,
    correctionVi: check.vietnameseTrapVi,
    noteVi: "Phản hồi mẫu chế độ Offline (sẽ chuyển sang hội thoại Gemini AI thời gian thực khi có khóa API).",
  };
}

// ---------- NGÂN HÀNG ĐỀ BIÊN – PHIÊN DỊCH VIỆT ↔ TRUNG (HSK 3–9) ----------

export const TRANSLATION_PROMPTS: TranslationPrompt[] = [
  {
    id: "tr-vi2zh-hsk3-1",
    level: 3,
    direction: "vi2zh",
    domain: "Đời sống · Trật tự câu",
    sourceText: "Tối qua tôi đã đặt quyển sách đó lên trên bàn ở phòng khách rồi.",
    referenceTarget: "昨晚我把那本书放在客厅的桌子上了。",
    keywords: ["把", "放", "桌子"],
    hintVi: "Dùng câu chữ 把 + động từ 放 + bổ ngữ kết quả 在…上; trạng ngữ thời gian 昨晚 đặt trước động từ.",
  },
  {
    id: "tr-vi2zh-hsk4-1",
    level: 4,
    direction: "vi2zh",
    domain: "Công việc · Phản biện nhẹ",
    sourceText: "Vì bạn đã đồng ý đảm nhận dự án này rồi thì nên dốc hết sức hoàn thành đúng hạn.",
    referenceTarget: "既然你已经答应负责这个项目了，就应该全力以赴按时完成。",
    keywords: ["既然", "就", "项目", "按时"],
    hintVi: "Dùng cặp liên từ 既然…就… (một khi đã… thì…); chú ý 负责 + tân ngữ.",
  },
  {
    id: "tr-vi2zh-hsk5-1",
    level: 5,
    direction: "vi2zh",
    domain: "Thương mại · So sánh lựa chọn",
    sourceText: "Thay vì bị động chờ khách hàng liên hệ, chúng ta chi bằng chủ động gửi bảng báo giá chi tiết trước.",
    referenceTarget: "与其被动地等待客户联系，我们不如先主动发一份详细的报价单。",
    keywords: ["与其", "不如", "主动", "报价"],
    hintVi: "Dùng cấu trúc lựa chọn 与其…不如… (thay vì… chi bằng…).",
  },
  {
    id: "tr-vi2zh-hsk6-1",
    level: 6,
    direction: "vi2zh",
    domain: "Kinh tế · Văn viết trang trọng",
    sourceText: "Kinh nghiệm tuy quan trọng, nhưng trong thời đại công nghệ thay đổi chóng mặt, năng lực tự học liên tục còn không thể thiếu hơn.",
    referenceTarget: "经验固然重要，但在技术日新月异的时代，持续自学的能力更是不可或缺。",
    keywords: ["固然", "但", "能力", "不可或缺"],
    hintVi: "Dùng cặp nhượng bộ văn viết 固然…但… và thành ngữ 不可或缺 / 日新月异.",
  },
  {
    id: "tr-vi2zh-hsk7-1",
    level: 7,
    direction: "vi2zh",
    domain: "Hợp đồng B2B · C1–C2",
    sourceText: "Xét thấy chuỗi cung ứng quốc tế gần đây biến động mạnh, hai bên nhất trí điều chỉnh thời hạn giao hàng nhằm giảm thiểu rủi ro thực hiện hợp đồng.",
    referenceTarget: "鉴于近期国际供应链大幅波动，双方一致同意调整交货期限，以降低履约风险。",
    keywords: ["鉴于", "供应链", "调整", "风险"],
    hintVi: "Mở đầu bằng giới từ văn viết 鉴于 (xét thấy…), dùng 双方一致同意 và 以 + mục đích.",
  },
  {
    id: "tr-vi2zh-hsk7-2",
    level: 7,
    direction: "vi2zh",
    domain: "Công nghệ & Xã hội · C1–C2",
    sourceText: "Không thể phủ nhận rằng trí tuệ nhân tạo nâng cao đáng kể hiệu suất làm việc; tuy nhiên, việc bảo vệ quyền riêng tư dữ liệu cũng cấp bách không kém.",
    referenceTarget: "不可否认，人工智能显著提升了工作效率；然而，数据隐私保护同样迫在眉睫。",
    keywords: ["不可否认", "人工智能", "然而", "隐私"],
    hintVi: "Dùng cụm chuyển ý 不可否认…然而… và các từ văn viết 显著提升, 迫在眉睫.",
  },
  {
    id: "tr-vi2zh-hsk7-3",
    level: 7,
    direction: "vi2zh",
    domain: "Phỏng vấn & Chiến lược · C1–C2",
    sourceText: "Sở dĩ sản phẩm này nhanh chóng chiếm lĩnh thị trường là bởi đội ngũ đã đánh trúng điểm đau thực sự của người dùng bản địa.",
    referenceTarget: "这款产品之所以能够迅速占领市场，是因为团队精准切中了本土用户的核心痛点。",
    keywords: ["之所以", "是因为", "市场", "用户"],
    hintVi: "Dùng kết cấu nguyên nhân trang trọng 之所以…是因为… (sở dĩ… là vì…).",
  },
  {
    id: "tr-vi2zh-hsk5-2",
    level: 5,
    direction: "vi2zh",
    domain: "Du lịch & Văn hóa",
    sourceText: "Dù lịch trình công tác tuần sau có bận đến đâu, tôi nhất định cũng sẽ dành nửa ngày đến thăm viện bảo tàng lịch sử địa phương.",
    referenceTarget: "不管下周出差日程有多忙，我都一定会抽出半天时间去参观当地的历史博物馆。",
    keywords: ["不管", "都", "参观", "博物馆"],
    hintVi: "Dùng 不管/无论…都… và 抽出时间 (dành/tranh thủ thời gian).",
  },
  {
    id: "tr-vi2zh-hsk6-2",
    level: 6,
    direction: "vi2zh",
    domain: "Báo chí & Môi trường",
    sourceText: "Thúc đẩy chuyển đổi xanh không chỉ là trách nhiệm của chính phủ, mà càng đòi hỏi sự chung tay lâu dài của doanh nghiệp và từng người tiêu dùng.",
    referenceTarget: "推动绿色转型不仅是政府的责任，更需要企业和每一位消费者的长期共同参与。",
    keywords: ["不仅", "更", "绿色", "消费者"],
    hintVi: "Dùng cấu trúc tăng tiến 不仅…更… (không chỉ… mà càng…).",
  },
  {
    id: "tr-zh2vi-hsk4-1",
    level: 4,
    direction: "zh2vi",
    domain: "Giao tiếp công sở",
    sourceText: "与其等到出了问题再补救，不如一开始就把各个环节的标准定清楚。",
    referenceTarget: "Thay vì đợi xảy ra sự cố rồi mới khắc phục, chi bằng ngay từ đầu đã quy định rõ tiêu chuẩn cho từng khâu.",
    keywords: ["thay vì", "khắc phục", "tiêu chuẩn"],
    hintVi: "Dịch thoát ý 补救 (khắc phục/chữa cháy) và 各个环节 (từng khâu), tránh dịch word-by-word.",
  },
  {
    id: "tr-zh2vi-hsk5-1",
    level: 5,
    direction: "zh2vi",
    domain: "Kinh tế tiêu dùng",
    sourceText: "随着直播电商的兴起，消费者的购物习惯正在发生潜移默化的变化。",
    referenceTarget: "Cùng với sự trỗi dậy của thương mại điện tử qua livestream, thói quen mua sắm của người tiêu dùng đang âm thầm thay đổi.",
    keywords: ["livestream", "thói quen", "thay đổi"],
    hintVi: "潜移默化 nghĩa là thay đổi âm thầm, mưa dầm thấm lâu — dịch tự nhiên sang tiếng Việt thay vì dịch từng chữ Hán-Việt cứng.",
  },
  {
    id: "tr-zh2vi-hsk6-1",
    level: 6,
    direction: "zh2vi",
    domain: "Quản trị & Lãnh đạo",
    sourceText: "真正优秀的管理者并非事事亲力亲为，而是懂得授权并激发团队成员的主观能动性。",
    referenceTarget: "Nhà quản lý thực sự xuất sắc không phải là người việc gì cũng tự tay làm, mà biết phân quyền và khơi dậy tính chủ động của các thành viên trong nhóm.",
    keywords: ["quản lý", "phân quyền", "chủ động"],
    hintVi: "并非 = không phải là; 亲力亲为 = tự tay làm mọi việc; 主观能动性 = tính chủ động sáng tạo.",
  },
  {
    id: "tr-zh2vi-hsk7-1",
    level: 7,
    direction: "zh2vi",
    domain: "Kinh tế số · C1–C2",
    sourceText: "数字经济在降低信息不对称的同时，也对传统行业的盈利模式构成了前所未有的挑战。",
    referenceTarget: "Kinh tế số một mặt giúp giảm thiểu tình trạng bất cân xứng thông tin, mặt khác cũng đặt ra thách thức chưa từng có đối với mô hình sinh lời của các ngành truyền thống.",
    keywords: ["kinh tế số", "thông tin", "thách thức"],
    hintVi: "信息不对称 = bất cân xứng thông tin; 盈利模式 = mô hình sinh lời/kinh doanh; 前所未有 = chưa từng có.",
  },
  {
    id: "tr-zh2vi-hsk7-2",
    level: 7,
    direction: "zh2vi",
    domain: "Hợp đồng & Pháp lý · C1–C2",
    sourceText: "本协议自双方授权代表签字盖章之日起生效，未尽事宜由双方另行协商并签署书面补充协议。",
    referenceTarget: "Thỏa thuận này có hiệu lực kể từ ngày đại diện có thẩm quyền của hai bên ký tên đóng dấu; những vấn đề chưa được quy định sẽ do hai bên tự thương lượng thêm và ký phụ lục bằng văn bản.",
    keywords: ["hiệu lực", "ký", "bằng văn bản"],
    hintVi: "未尽事宜 = các vấn đề chưa đề cập/quy định hết; 书面补充协议 = phụ lục bổ sung bằng văn bản.",
  },
  {
    id: "tr-zh2vi-hsk7-3",
    level: 7,
    direction: "zh2vi",
    domain: "Văn hóa & Xã hội · C1–C2",
    sourceText: "跨文化沟通的关键不在于消除差异，而在于以开放包容的心态理解彼此背后的价值逻辑。",
    referenceTarget: "Chìa khóa của giao tiếp liên văn hóa không nằm ở việc xóa bỏ khác biệt, mà ở tâm thế cởi mở, bao dung để thấu hiểu hệ giá trị phía sau mỗi bên.",
    keywords: ["văn hóa", "khác biệt", "giá trị"],
    hintVi: "Chú ý cặp đối lập 不在于…而在于… (không nằm ở… mà nằm ở…).",
  },
];

export function gradeTranslationOffline(input: TranslationInput, pyFn?: PinyinFn): TranslationOutput {
  const toPy = pyFn ?? cachedPinyinFn ?? (() => "");
  const userText = input.userTranslation.trim();
  const ref = (input.referenceTarget ?? "").trim();
  const keywords = input.keywords ?? [];

  if (userText.length < 4) {
    return {
      source: "offline",
      score: 15,
      accuracy: 15,
      fluency: 15,
      register: 15,
      referenceTarget: ref || "Hãy nhập bản dịch hoàn chỉnh để hệ thống đối chiếu.",
      referencePy: input.direction === "vi2zh" && ref ? toPy(ref) : undefined,
      feedbackVi: "Bản dịch còn quá ngắn — hãy dịch trọn vẹn cả câu rồi bấm chấm nhé.",
      notesVi: ["Bạn có thể mở gợi ý từ khóa nếu đang bí ý."],
    };
  }

  const notes: string[] = [];
  const hasRef = ref.length > 0;
  let accuracy = hasRef ? 78 : 65;
  let fluency = hasRef ? 82 : 70;
  let register = hasRef ? 80 : 68;

  if (input.direction === "vi2zh") {
    const hanLen = countHanChars(userText);
    if (hanLen < 4) {
      accuracy = 25;
      fluency = 25;
      register = 25;
      notes.push("Bản dịch sang tiếng Trung cần được viết bằng chữ Hán (bạn có thể gõ Pinyin không dấu trên ô nhập).");
    } else {
      const baseCheck = checkSentenceOffline({ sentence: userText, level: input.level ?? 5 });
      if (baseCheck.vietnameseTrapVi) {
        fluency -= 18;
        notes.push(baseCheck.vietnameseTrapVi);
      }
      if (keywords.length > 0) {
        const hit = keywords.filter((kw) => userText.includes(kw));
        const ratio = hit.length / keywords.length;
        accuracy = Math.round(45 + ratio * 50);
        const missing = keywords.filter((kw) => !userText.includes(kw));
        if (missing.length > 0) {
          notes.push(`Chưa thấy dùng các từ/cấu trúc trọng tâm gợi ý: ${missing.join(", ")} (nếu bạn dùng từ đồng nghĩa tương đương thì vẫn chấp nhận được).`);
        } else {
          notes.push(`Rất tốt! Bạn đã vận dụng đủ ${hit.length}/${keywords.length} từ khóa/cấu trúc trọng tâm.`);
        }
      } else if (!hasRef) {
        notes.push("Đề tự nhập ở chế độ Offline chỉ rà soát được bẫy ngữ pháp và văn phong cơ bản (chưa có đáp án gốc để đối chiếu ngữ nghĩa). Hãy bật khóa Gemini AI để chấm chính xác 100% nghĩa.");
      }
      if ((input.level ?? 4) >= 6) {
        const connectors = countWrittenConnectors(userText).filter((c) => HIGH_REGISTER_CONNECTORS.has(c));
        if (connectors.length > 0) {
          register = Math.min(95, register + 10);
          notes.push(`Đã có yếu tố văn viết trang trọng (书面语): ${connectors.join(", ")}.`);
        } else {
          register -= 8;
          notes.push("Ở cấp độ HSK 6–9, hãy ưu tiên từ nối văn viết (鉴于, 固然, 然而, 不可否认, 之所以…) thay cho khẩu ngữ.");
        }
      }
    }
  } else {
    // ZH -> VI
    const lower = userText.toLowerCase();
    const wordCount = userText.split(/\s+/).filter(Boolean).length;
    const srcHanCount = countHanChars(input.sourceText);
    if (wordCount < 5 || (srcHanCount >= 12 && wordCount < srcHanCount * 0.6)) {
      accuracy -= 20;
      fluency -= 22;
      notes.push("Bản dịch tiếng Việt hơi ngắn so với độ dài câu gốc tiếng Trung, hãy kiểm tra xem có bị bỏ sót vế nào không.");
    }
    if (keywords.length > 0) {
      const hit = keywords.filter((kw) => lower.includes(kw.toLowerCase()));
      const ratio = hit.length / keywords.length;
      accuracy = Math.round(50 + ratio * 45);
      const missing = keywords.filter((kw) => !lower.includes(kw.toLowerCase()));
      if (missing.length > 0) {
        notes.push(`Gợi ý đối chiếu các ý cốt lõi: ${missing.join(", ")}.`);
      } else {
        notes.push("Bản dịch tiếng Việt đã bám sát đầy đủ các ý trọng tâm của câu gốc.");
      }
    } else if (hasRef) {
      // So khớp tỷ lệ từ vựng nội dung với bản dịch chuẩn (khi mở từ Bài đọc có sẵn p.vi)
      const refTokens = ref
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 3);
      const uniqRef = [...new Set(refTokens)];
      if (uniqRef.length >= 4) {
        const hitCount = uniqRef.filter((t) => lower.includes(t)).length;
        const overlap = hitCount / uniqRef.length;
        accuracy = Math.round(28 + Math.min(1, overlap * 1.45) * 68);
        fluency = Math.round(45 + Math.min(1, overlap * 1.3) * 48);
        if (overlap < 0.25) {
          notes.push("Bản dịch của bạn lệch khá xa nội dung đoạn gốc — hãy đối chiếu trực tiếp với bản dịch chuẩn bên dưới.");
        } else {
          notes.push("Bản dịch đã khớp tốt mạch nội dung chính của đoạn đọc; xem bản dịch chuẩn bên dưới để tinh chỉnh thêm câu chữ.");
        }
      }
    } else {
      notes.push("Đề tự nhập không có đáp án mẫu Offline — hệ thống chỉ kiểm tra hình thức (độ dài, không sót chữ Hán). Hãy bật khóa Gemini AI để chấm chính xác ngữ nghĩa và sinh bản dịch chuẩn.");
    }
    if (/[\u4e00-\u9fff]/.test(userText)) {
      fluency -= 20;
      notes.push("Còn sót chữ Hán chưa chuyển ngữ sang tiếng Việt.");
    }
  }

  accuracy = Math.max(20, Math.min(96, accuracy));
  fluency = Math.max(20, Math.min(96, fluency));
  register = Math.max(20, Math.min(96, register));
  const score = Math.round(accuracy * 0.45 + fluency * 0.35 + register * 0.2);

  return {
    source: "offline",
    score,
    accuracy,
    fluency,
    register,
    referenceTarget: hasRef ? ref : "",
    referencePy: input.direction === "vi2zh" && hasRef ? toPy(ref) : undefined,
    feedbackVi: !hasRef
      ? "Chế độ kiểm tra nhanh Offline cho đề tự nhập (chưa có đáp án đối chiếu ngữ nghĩa)."
      : score >= 80
        ? "Bản dịch chắc tay, đúng ý cốt lõi và giữ được mạch tự nhiên!"
        : "Bản dịch cần chỉnh thêm về nghĩa hoặc cách diễn đạt — đối chiếu bản dịch chuẩn bên dưới nhé.",
    notesVi: notes.length ? notes : ["Hãy so sánh bản dịch của bạn với bản dịch chuẩn tham khảo để học thêm cách chọn từ."],
    noteVi: "Đang chấm nhanh Offline. Khi bật khóa Gemini AI, hệ thống sẽ chấm sâu ngữ nghĩa, sắc thái ẩn dụ và đề xuất nâng cấp từng cụm từ.",
  };
}

// ---------- NGÂN HÀNG ĐỀ VIẾT LUẬN HSK 4–5, TÓM TẮT HSK 6 (缩写) & NGHỊ LUẬN HSK 7–9 ----------

export const ESSAY_PROMPTS: EssayPrompt[] = [
  // HSK 4–5: Đoạn văn theo 5 từ khóa (80–150 chữ)
  {
    id: "essay-hsk45-1",
    taskType: "hsk45_para",
    level: 4,
    title: "Kế hoạch học ngoại ngữ hiệu quả",
    promptVi: "Viết một đoạn văn ngắn (80–150 chữ Hán) kể về thói quen hoặc kế hoạch học tiếng Trung của bạn, bắt buộc lồng ghép cả 5 từ khóa bên dưới.",
    minChars: 80,
    maxChars: 160,
    keywords: ["坚持", "习惯", "提高", "方法", "收获"],
    outlineVi: [
      "Mở đoạn: Nêu khó khăn ban đầu khi mới học.",
      "Thân đoạn: Thay đổi 方法 (phương pháp) và tạo 习惯 (thói quen) 坚持 (kiên trì) mỗi ngày.",
      "Kết đoạn: Kết quả 提高 (nâng cao) rõ rệt và cảm nhận 收获 (thu hoạch).",
    ],
  },
  {
    id: "essay-hsk45-2",
    taskType: "hsk45_para",
    level: 5,
    title: "Kỷ niệm một chuyến đi đáng nhớ",
    promptVi: "Viết một đoạn văn 80–150 chữ Hán về một chuyến du lịch hoặc công tác giúp bạn mở mang tầm mắt, sử dụng đủ 5 từ khóa.",
    minChars: 80,
    maxChars: 160,
    keywords: ["风景", "体验", "意外", "印象", "珍惜"],
    outlineVi: [
      "Giới thiệu điểm đến và 风景 (phong cảnh) đặc sắc.",
      "Kể một chi tiết 意外 (bất ngờ) nhưng mang lại 体验 (trải nghiệm) thú vị.",
      "Đúc kết 印象 (ấn tượng) sâu sắc và bài học 珍惜 (trân trọng).",
    ],
  },
  {
    id: "essay-hsk45-3",
    taskType: "hsk45_para",
    level: 5,
    title: "Áp lực công việc & cân bằng cuộc sống",
    promptVi: "Viết đoạn văn 80–150 chữ Hán chia sẻ cách bạn điều chỉnh tâm trạng khi gặp áp lực, sử dụng đủ 5 từ khóa.",
    minChars: 80,
    maxChars: 160,
    keywords: ["压力", "调整", "效率", "沟通", "平衡"],
    outlineVi: [
      "Nêu thực trạng công việc hiện đại dễ sinh 压力.",
      "Cách 调整 nhịp sống, chủ động 沟通 để tăng 效率.",
      "Kết luận về sự 平衡 giữa sự nghiệp và sức khỏe.",
    ],
  },

  // HSK 6: Đọc văn bản 10 phút → Ẩn văn bản → Tóm tắt (缩写) 200–400 chữ
  {
    id: "essay-hsk6-1",
    taskType: "hsk6_summary",
    level: 6,
    title: "缩写 · Lựa chọn giữa tốc độ và sự bền bỉ",
    promptVi: "Đọc kỹ câu chuyện bên dưới (chuẩn thi HSK 6: đọc 10 phút rồi bấm Ẩn đề để viết), sau đó viết lại bằng lời của chính bạn dài 200–400 chữ Hán. Tuyệt đối không chép nguyên văn!",
    minChars: 200,
    maxChars: 400,
    keywords: ["创业", "质量", "口碑", "坚持"],
    sourcePassage:
      "十年前，周明和两位大学同学在杭州合伙创办了一家小型茶叶电商公司。当时直播带货刚刚兴起，不少同行为了迅速扩大销量，选择压低进货成本，用价格战吸引流量。周明的合伙人也曾多次建议，不如降低茶叶等级、加大广告投放，先把营业额冲上去再说。然而，周明在走访了福建和云南的十几个茶山后，坚持认为茶叶属于复购率极高的产品，如果第一批顾客喝出品质问题，再多的广告也留不住人心。于是，公司顶着资金紧张的压力，建立了严格的产地溯源和人工抽检制度，甚至主动淘汰了三家报价很低但稳定性不足的供应商。头两年，公司的增长速度远远落后于竞争对手，团队里也有人动摇离开。但到了第三年，靠着老顾客口口相传的良好口碑，复购率突破了百分之六十，不少主打低价的同行反而因退货率过高相继退出市场。后来在行业分享会上，周明感慨道：在浮躁的市场里，慢一点打磨品质，其实才是最快的成长方式。",
    outlineVi: [
      "Nhân vật & bối cảnh: Chu Minh cùng bạn lập công ty trà TMĐT tại Hàng Châu cách đây 10 năm.",
      "Xung đột: Đối thủ đánh giá rẻ; Chu Minh khảo sát vùng trà và kiên quyết giữ chuẩn chất lượng & truy xuất nguồn gốc.",
      "Diễn biến: 2 năm đầu tăng chậm, có người rời đi; năm thứ 3 nhờ uy tín (口碑) tỷ lệ mua lại >60%, đối thủ giá rẻ rời cuộc chơi.",
      "Thông điệp: Dùng từ ngữ của bạn để tóm gọn triết lý “chậm mà chắc” — không đưa bình luận cá nhân ngoài bài.",
    ],
  },
  {
    id: "essay-hsk6-2",
    taskType: "hsk6_summary",
    level: 6,
    title: "缩写 · Chiếc ghế gỗ ở tiệm sửa đồng hồ cũ",
    promptVi: "Đọc câu chuyện về người thợ sửa đồng hồ lão thành, ẩn đề đọc và viết lại bản tóm tắt (缩写) khoảng 200–400 chữ Hán, giữ đúng mạch cốt truyện và diễn đạt lại bằng ngôn ngữ của bạn.",
    minChars: 200,
    maxChars: 400,
    keywords: ["修表", "耐心", "手艺", "传承"],
    sourcePassage:
      "老街拐角有一家不足十平方米的修表铺，店主陈师傅今年六十八岁，守着这张木头工作台已经整整四十五年。随着智能手机和电子手表的普及，专门来修机械表的顾客越来越少，街坊们劝他早点关门享清福，可陈师傅总笑着说，街坊邻里家里还有几块传家老表，他关了门，大家就没地方修了。去年秋天，刚毕业的年轻人林浩因为修不好祖父留下的老式上海牌手表，慕名找到陈师傅。陈师傅戴上放大镜，足足花了三个下午，把锈蚀的发条和齿轮一一拆洗校准，最后分文不收，只嘱咐林浩以后每隔两年要给机芯上油。林浩被这份沉静的专注深深打动，辞去了原先焦虑浮躁的销售工作，请求拜师学艺。起初陈师傅担心年轻人吃不了苦，便让他连续一个月只练习拆装废弃机芯。没想到林浩每天准时来报到，笔记写满了两大本。如今，小店门口多了一块手写木牌，林浩负责在短视频平台科普机械表保养知识，陈师傅继续坐镇修表，冷清多年的老铺又重新热闹起来。",
    outlineVi: [
      "Mở bài: Thầy Trần (68 tuổi) giữ tiệm sửa đồng hồ cơ 45 năm dù ít khách.",
      "Nút thắt: Chàng trai trẻ Lâm Hạo mang đồng hồ cũ của ông nội tới sửa; thầy Trần tận tâm sửa 3 buổi chiều không lấy tiền.",
      "Phát triển: Lâm Hạo cảm động xin bái sư, vượt qua 1 tháng thử thách tháo lắp máy hỏng.",
      "Kết thúc: Hai thầy trò kết hợp kỹ nghệ truyền thống và video ngắn giúp tiệm cũ đông vui trở lại.",
    ],
  },

  // HSK 7–9: Nghị luận học thuật C1–C2 (350–700 chữ)
  {
    id: "essay-hsk79-1",
    taskType: "hsk79_essay",
    level: 7,
    title: "Nghị luận HSK 7–9 · Trí tuệ nhân tạo có làm suy giảm tư duy độc lập?",
    promptVi: "Viết bài nghị luận học thuật dài 350–650 chữ Hán phân tích tác động hai mặt của AI tạo sinh lên năng lực tư duy độc lập của sinh viên đại học, và đề xuất giải pháp sử dụng AI có trách nhiệm.",
    minChars: 320,
    maxChars: 700,
    keywords: ["人工智能", "独立思考", "效率", "批判性", "规范"],
    outlineVi: [
      "Mở bài (提出论点): Nêu sự phổ biến của AI tạo sinh và lập trường cân bằng (không bài xích, không lệ thuộc).",
      "Luận điểm 1 (正面价值): Nâng cao hiệu suất tra cứu, cá nhân hóa học tập (不可否认 / 一方面).",
      "Luận điểm 2 (潜在风险): Ỷ lại vào đáp án sẵn có, xói mòn năng lực phản biện (然而 / 另一方面).",
      "Giải pháp & Kết luận (对策与总结): Đổi mới cách đánh giá giáo dục, coi AI là công cụ hỗ trợ (综上所述).",
    ],
  },
  {
    id: "essay-hsk79-2",
    taskType: "hsk79_essay",
    level: 7,
    title: "Nghị luận HSK 7–9 · Làm việc từ xa (远程办公) trong kỷ nguyên số",
    promptVi: "Viết bài nghị luận 350–650 chữ Hán bàn về xu hướng làm việc từ xa và mô hình kết hợp (混合办公): lợi ích đối với doanh nghiệp & nhân sự, thách thức quản trị và triển vọng tương lai.",
    minChars: 320,
    maxChars: 700,
    keywords: ["远程办公", "协作", "成本", "凝聚力", "趋势"],
    outlineVi: [
      "Đặt vấn đề: Quá trình số hóa thúc đẩy 远程办公 trở thành bình thường mới.",
      "Phân tích lợi ích: Tiết kiệm chi phí mặt bằng/di chuyển, mở rộng biên độ tuyển dụng nhân tài.",
      "Phân tích thách thức: Ranh giới công việc–cuộc sống mờ nhạt, giảm sự gắn kết đội ngũ (凝聚力).",
      "Kết luận: Mô hình 混合办公 (hybrid) cùng cơ chế đánh giá theo đầu ra sẽ là xu thế chủ đạo.",
    ],
  },
  {
    id: "essay-hsk79-3",
    taskType: "hsk79_essay",
    level: 7,
    title: "Nghị luận HSK 7–9 · Bảo tồn văn hóa truyền thống trong đô thị hóa",
    promptVi: "Viết bài nghị luận 350–650 chữ Hán thảo luận cách cân bằng giữa hiện đại hóa đô thị và bảo tồn di sản văn hóa địa phương tại các thành phố châu Á.",
    minChars: 320,
    maxChars: 700,
    keywords: ["城市化", "传统文化", "保护", "创新", "可持续发展"],
    outlineVi: [
      "Mở bài: Mâu thuẫn giữa tốc độ đô thị hóa và nguy cơ đồng hóa bản sắc đô thị.",
      "Luận chứng 1: Bảo tồn không phải là “đóng băng trong bảo tàng” mà cần gắn với đời sống đương đại.",
      "Luận chứng 2: Kết hợp công nghệ số và du lịch văn hóa bền vững (文化赋能).",
      "Kết bài: Đô thị đáng sống là nơi dung hòa tiện nghi hiện đại và ký ức lịch sử.",
    ],
  },
];

const SPOKEN_TO_WRITTEN_HINTS: { spoken: string; written: string; noteVi: string }[] = [
  { spoken: "所以", written: "因此 / 从而", noteVi: "Dùng 因此 hoặc 从而 trong bài luận sẽ học thuật hơn 所以." },
  { spoken: "但是", written: "然而 / 不过", noteVi: "Thay một vài chữ 但是 bằng 然而 để tránh lặp từ khẩu ngữ." },
  { spoken: "还有", written: "此外 / 不仅如此", noteVi: "Dùng 此外 hoặc 不仅如此 khi mở rộng ý mới trong đoạn nghị luận." },
  { spoken: "很多", written: "诸多 / 大量", noteVi: "Trong văn viết HSK 6–9, 诸多 hoặc 大量 trang trọng hơn 很多." },
  { spoken: "因为", written: "由于 / 鉴于", noteVi: "Dùng 由于 hoặc 鉴于 ở đầu câu để tăng sắc thái báo cáo/học thuật." },
  { spoken: "觉得", written: "认为 / 主张", noteVi: "Dùng 认为 hoặc 主张 khi trình bày quan điểm nghị luận." },
];

export function gradeEssayOffline(input: EssayInput): EssayOutput {
  const text = input.essay.trim();
  const hanCharCount = countHanChars(text);
  const minChars = input.minChars ?? 80;
  const maxChars = input.maxChars ?? 600;
  const keywords = input.keywords ?? [];
  const connectorsUsed = countWrittenConnectors(text);
  const highConnectors = connectorsUsed.filter((c) => HIGH_REGISTER_CONNECTORS.has(c));

  const verbatimOverlapPct =
    input.taskType === "hsk6_summary" && input.sourcePassage
      ? computeVerbatimOverlapPct(text, input.sourcePassage)
      : undefined;

  if (hanCharCount < 15) {
    return {
      source: "offline",
      score: 15,
      content: 15,
      grammar: 15,
      vocabulary: 15,
      coherence: 15,
      hanCharCount,
      verbatimOverlapPct,
      connectorsUsed,
      feedbackVi: `Bài viết mới có ${hanCharCount} chữ Hán — quá ngắn để đánh giá. Hãy viết tối thiểu ${minChars} chữ Hán nhé!`,
      strengthsVi: [],
      issuesVi: [`Chưa đạt độ dài tối thiểu (${hanCharCount}/${minChars} chữ Hán).`],
    };
  }

  const strengths: string[] = [];
  const issues: string[] = [];

  // 1. Nội dung & Độ dài + Từ khóa + Tỷ lệ chép (nếu HSK 6)
  let content = 82;
  if (hanCharCount < minChars) {
    const ratio = hanCharCount / minChars;
    content -= Math.round((1 - ratio) * 35);
    issues.push(`Độ dài hiện có ${hanCharCount} chữ Hán, còn thiếu ${minChars - hanCharCount} chữ so với yêu cầu tối thiểu (${minChars} chữ).`);
  } else if (hanCharCount > maxChars + 60) {
    content -= 8;
    issues.push(`Bài hơi dài (${hanCharCount} chữ so với khung khuyến nghị ${minChars}–${maxChars} chữ), nên cô đọng lại.`);
  } else {
    strengths.push(`Độ dài rất chuẩn (${hanCharCount} chữ Hán, nằm gọn trong khung ${minChars}–${maxChars} chữ).`);
  }

  if (keywords.length > 0) {
    const hit = keywords.filter((kw) => text.includes(kw));
    const missing = keywords.filter((kw) => !text.includes(kw));
    if (missing.length === 0) {
      content = Math.min(96, content + 8);
      strengths.push(`Sử dụng đầy đủ ${hit.length}/${keywords.length} từ khóa trọng tâm.`);
    } else {
      content -= Math.min(25, missing.length * 6);
      issues.push(`Còn thiếu từ khóa gợi ý: ${missing.join(", ")}.`);
    }
  }

  if (verbatimOverlapPct !== undefined) {
    if (verbatimOverlapPct > 35) {
      content -= 24;
      issues.push(`Cảnh báo đạo văn HSK 6 缩写: Tỷ lệ trùng 4 chữ liên tiếp với văn bản gốc là ${verbatimOverlapPct}% (ngưỡng an toàn ≤ 35%). Hãy diễn đạt lại bằng câu chữ của chính bạn!`);
    } else {
      strengths.push(`Tốt! Tỷ lệ trùng nguyên văn với đề gốc chỉ ${verbatimOverlapPct}% (≤ 35%) — đúng tinh thần tóm tắt 缩写.`);
    }
  }

  // 2. Ngữ pháp & Lỗi bẫy cơ bản
  let grammar = 84;
  if (text.includes("不有")) {
    grammar -= 15;
    issues.push("Mắc lỗi phủ định cơ bản “不有” — cần sửa thành “没有”.");
  }
  const sentences = text.split(/[。！？!?]/).filter((s) => countHanChars(s) >= 2);
  if (sentences.length < 3) {
    grammar -= 12;
    issues.push("Bài ít dấu câu ngắt ý (。！？) — nên tách thành các câu rõ ràng, tránh viết 1 câu quá dài.");
  } else {
    strengths.push(`Chia câu rõ ràng (${sentences.length} câu hoàn chỉnh).`);
  }

  // 3. Từ vựng & Văn phong 书面语
  let vocabulary = 76;
  if (highConnectors.length >= 2) {
    vocabulary += 14;
    strengths.push(`Sử dụng tốt các liên từ văn viết (${highConnectors.slice(0, 5).join(", ")}).`);
  } else if (input.taskType === "hsk79_essay") {
    vocabulary -= 10;
    issues.push("Bài nghị luận HSK 7–9 nên bổ sung ít nhất 2–3 liên từ văn viết học thuật (因此, 然而, 此外, 不可否认, 综上所述…).");
  }

  const writtenUpgrades = SPOKEN_TO_WRITTEN_HINTS.filter((h) => text.includes(h.spoken)).slice(0, 4);

  // 4. Mạch lạc & Bố cục đoạn
  let coherence = 78;
  const paragraphs = text.split(/\n+/).map((p) => p.trim()).filter((p) => countHanChars(p) >= 5);
  if (input.taskType === "hsk79_essay" && paragraphs.length < 3) {
    coherence -= 10;
    issues.push("Bài nghị luận HSK 7–9 nên tách tối thiểu 3 đoạn (Mở bài – Thân bài – Kết luận) để lập luận mạch lạc.");
  } else if (paragraphs.length >= 2) {
    coherence += 10;
    strengths.push(`Bố cục chia ${paragraphs.length} đoạn sáng rõ, dễ theo dõi mạch lập luận.`);
  }
  if (connectorsUsed.length >= 2) coherence = Math.min(95, coherence + 6);

  content = Math.max(20, Math.min(96, content));
  grammar = Math.max(20, Math.min(96, grammar));
  vocabulary = Math.max(20, Math.min(96, vocabulary));
  coherence = Math.max(20, Math.min(96, coherence));
  const score = Math.round(content * 0.3 + grammar * 0.25 + vocabulary * 0.25 + coherence * 0.2);

  return {
    source: "offline",
    score,
    content,
    grammar,
    vocabulary,
    coherence,
    hanCharCount,
    verbatimOverlapPct,
    connectorsUsed,
    feedbackVi:
      score >= 82
        ? "Bài viết đạt khung chuẩn rất tốt về độ dài, mạch ý và từ khóa!"
        : "Bài đã có khung ý cơ bản — xem danh sách điểm cần cải thiện và gợi ý nâng cấp văn viết bên dưới.",
    strengthsVi: strengths.length ? strengths : ["Đã hoàn thành bài viết bằng chữ Hán và bám sát chủ đề."],
    issuesVi: issues,
    writtenUpgrades: writtenUpgrades.length ? writtenUpgrades : undefined,
    noteVi: "Đang chấm nhanh Offline theo chuẩn rubric 4 tiêu chí (độ dài, từ khóa, liên từ 书面语, tỷ lệ chép 缩写). Bật Gemini AI để nhận bài viết lại chuẩn C1–C2 và sửa lỗi diễn đạt chi tiết từng câu.",
  };
}
