// Mô-đun Trợ lý AI NopoChin: định nghĩa kiểu dữ liệu, quản lý khóa BYOK cục bộ (chỉ lưu localStorage trên máy người học)
// và bộ chấm cấu trúc câu tiếng Trung Offline chuyên bắt lỗi tư duy dịch từng chữ của người Việt.
import { pinyin } from "pinyin-pro";

export interface SentenceCheckInput {
  sentence: string;
  target?: string;      // từ vựng hoặc cấu trúc mục tiêu, vd: "把", "既然…就…"
  grammarTitle?: string;
  level?: number;       // 1..6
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

export const BYOK_STORAGE_KEY = "nopochin-byok-gemini";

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
  // Nếu có dấu "/" biểu thị các phương án thay thế (vd: "无论/不管…都"), tách theo vế "…"
  const segments = target.split(/[…\.]{1,3}|—|->/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const seg of segments) {
    // Nếu trong 1 vế có "/" thì chỉ cần 1 trong các từ đó; ở đây lấy đại diện đầu hoặc kiểm tra nhóm
    const alts = seg.split(/[\/|]/).flatMap((part) => part.match(/\p{Script=Han}+/gu) ?? []);
    if (alts.length === 1) out.push(alts[0]);
  }
  return out;
}

/**
 * Chấm cấu trúc câu tiếng Trung tức thì (Offline 100%):
 * Phát hiện các lỗi giao thoa Việt -> Trung phổ biến nhất khi mất mạng hoặc chưa có khóa API.
 */
export function checkSentenceOffline(input: SentenceCheckInput): SentenceCheckOutput {
  const raw = input.sentence.trim();
  const hanChars = [...raw].filter((c) => /\p{Script=Han}/u.test(c));
  if (hanChars.length < 2) {
    return {
      source: "offline",
      score: 15,
      isNatural: false,
      correctedZh: raw || "请写一个汉语句子。",
      correctedPy: pinyin(raw || "请写一个汉语句子。"),
      meaningVi: "Câu quá ngắn hoặc chưa có chữ Hán.",
      praiseVi: "Hãy thử viết ít nhất một cụm hoặc câu hoàn chỉnh bằng chữ Hán nhé!",
      vietnameseTrapVi: "Bạn có thể dùng thanh bộ gõ Pinyin hoặc nói vào micro để nhập chữ Hán.",
    };
  }

  let score = 88;
  const traps: string[] = [];
  let fixed = raw;

  // 1. Kiểm tra dấu kết câu tiếng Trung
  if (!/[。！？!?]$/.test(fixed)) {
    fixed += "。";
    score -= 4;
  }

  // 2. Kiểm tra từ vựng / cấu trúc mục tiêu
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

  // 3. Lỗi kinh điển 1: "不有" thay vì "没有"
  if (raw.includes("不有")) {
    score -= 25;
    fixed = fixed.replace(/不有/g, "没有");
    traps.push("Động từ 有 (có) luôn phủ định bằng 没有, tuyệt đối không dùng 不有.");
  }

  // 4. Lỗi kinh điển 2: Dùng "是" trực tiếp trước tính từ ("我是很忙" / "他是高")
  const shiAdj = /(我|你|他|她|它|我们|你们|他们|这|那)是(很|非常|太)?(忙|累|好|高|大|小|漂亮|高兴|贵|便宜|好吃|冷|热)/u;
  if (shiAdj.test(raw) && !raw.includes("的")) {
    score -= 20;
    fixed = fixed.replace(shiAdj, (_m, subj, adv, adj) => `${subj}${adv || "很"}${adj}`);
    traps.push("Lỗi dịch từng chữ Việt → Trung: Trước tính từ miêu tả không dùng 是 (“là”), hãy dùng 很 + Tính từ (vd: 我很忙).");
  }

  // 5. Lỗi kinh điển 3: Đặt trạng từ thời gian ở cuối câu kiểu tiếng Việt ("我去北京明天")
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

  // 6. Lỗi kinh điển 4: Câu chữ 把 kết thúc bằng động từ trần trụi1 chữ không có bổ ngữ/trợ từ
  if (raw.includes("把") && /把.+[\u4e00-\u9fff][。！？.!?]*$/u.test(raw) && !/(了|着|完|好|掉|走|来|去|住|开|上|下|进|出|到|在|给|成|干净|清楚)[。！？.!?]*$/u.test(raw)) {
    score -= 18;
    traps.push("Trong câu chữ 把, sau động từ bắt buộc phải có thành phần xử lý kết quả (như 了, 完, 好, 在…, 给…), không để động từ đứng trơ trọi cuối câu.");
  }

  score = Math.max(20, Math.min(96, score));
  const isNatural = score >= 80 && traps.length === 0;

  return {
    source: "offline",
    score,
    isNatural,
    correctedZh: fixed,
    correctedPy: pinyin(fixed),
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
    openingVi: "Xin chào! Chào mừng quý khách, bạn muốn uống gì ạ?",
  },
  {
    id: "ket-ban",
    title: "Làm quen bạn mới Trung Quốc",
    level: 2,
    aiPersona: "Sinh viên đại học Bắc Kinh tên Tiểu Minh (小明)",
    openingZh: "你好！我叫小明。你是哪国人？你学汉语多久了？",
    openingVi: "Chào bạn! Mình tên Tiểu Minh. Bạn là người nước nào, học tiếng Trung bao lâu rồi?",
  },
  {
    id: "thue-nha",
    title: "Hỏi thuê căn hộ & thương lượng tiền cọc",
    level: 3,
    aiPersona: "Chủ nhà cho thuê căn hộ gần ga tàu điện ngầm",
    openingZh: "你好，这套房子离地铁站只有五分钟。你想租多长时间？",
    openingVi: "Chào bạn, căn này cách ga tàu điện ngầm chỉ 5 phút thôi. Bạn định thuê bao lâu?",
  },
  {
    id: "taobao-1688",
    title: "Hỏi nguồn hàng sỉ & mặc cả trên 1688",
    level: 4,
    aiPersona: "Chủ xưởng sản xuất tại Quảng Châu trên sàn 1688",
    openingZh: "亲，你好！这款产品我们是源头工厂，请问你要订多少件？",
    openingVi: "Chào bạn nhé! Mẫu này bên mình là xưởng gốc luôn, xin hỏi bạn muốn đặt bao nhiêu chiếc?",
  },
  {
    id: "phong-van",
    title: "Phỏng vấn ứng tuyển công ty Trung Quốc",
    level: 4,
    aiPersona: "Trưởng phòng Nhân sự (HR) công ty thương mại Trung Quốc tại Việt Nam",
    openingZh: "你好，请先用汉语简单介绍一下你自己和以前的工作经验吧。",
    openingVi: "Chào bạn, trước tiên mời bạn giới thiệu ngắn gọn bằng tiếng Trung về bản thân và kinh nghiệm làm việc trước đây nhé.",
  },
  {
    id: "dam-phan",
    title: "Đàm phán tiến độ giao hàng & điều khoản hợp đồng",
    level: 5,
    aiPersona: "Giám đốc kinh doanh đối tác xuất nhập khẩu Thâm Quyến",
    openingZh: "林总您好，关于这批货的交货期和付款方式，我们今天进一步确认一下吧。",
    openingVi: "Chào Giám đốc Lâm, về thời hạn giao lô hàng này và phương thức thanh toán, hôm nay chúng ta xác nhận kỹ hơn nhé.",
  },
];

export function replyRoleplayOffline(input: RoleplayInput): RoleplayOutput {
  const check = checkSentenceOffline({ sentence: input.userMessage, level: input.level });
  const followUps = [
    { zh: "明白了！那你还有别的要求或者问题吗？", vi: "Mình hiểu rồi! Vậy bạn còn yêu cầu hay câu hỏi nào khác không?" },
    { zh: "没问题，我们可以按照你说的来安排。你觉得怎么样？", vi: "Không vấn đề gì, bên mình có thể sắp xếp theo ý bạn. Bạn thấy thế nào?" },
    { zh: "好的，你的汉语说得很清楚！接下来你想了解哪方面？", vi: "Được nhé, tiếng Trung của bạn nói rất rõ ràng! Tiếp theo bạn muốn tìm hiểu mặt nào?" },
  ];
  const pick = followUps[input.history.length % followUps.length];
  return {
    source: "offline",
    replyZh: pick.zh,
    replyPy: pinyin(pick.zh),
    replyVi: pick.vi,
    correctionZh: check.isNatural ? undefined : check.correctedZh,
    correctionVi: check.vietnameseTrapVi,
    noteVi: "Phản hồi mẫu chế độ Offline (sẽ chuyển sang hội thoại Gemini AI thời gian thực khi có khóa API).",
  };
}
