import type { LessonProgress } from "@/store/progress";
import type { MouthMode } from "@/components/starter/MouthDiagram";

export interface StarterSoundCard {
  py: string;          // ký hiệu hiển thị (vd: "mā", "zhī", "jū")
  syllableKey: string; // khóa tra file MP3 ("ma", "zhi", "ju", "lv")
  tone: 1 | 2 | 3 | 4 | 5;
  hz: string;          // chữ Hán mẫu ("妈", "知", "居")
  vi: string;          // nghĩa Việt & gợi ý đọc
}

export interface StarterQuizItem {
  q: string;
  audio?: { syllableKey: string; tone: 1 | 2 | 3 | 4; hz: string };
  options: string[];
  answer: number;      // chỉ số đáp án đúng (0..3)
  explain: string;
}

export interface StarterStrokeRule {
  ruleZh: string;
  ruleVi: string;
  desc: string;
  exampleHz: string;
  exampleVi: string;
}

export interface StarterDay {
  day: number;         // 1..7
  id: string;          // "starter-1".."starter-7"
  title: string;
  subtitle: string;
  badge: string;
  minutes: number;
  goal: string;
  diagram?: MouthMode;
  compareDiagram?: MouthMode;
  notes: { heading: string; points: string[] }[];
  sounds: StarterSoundCard[];
  strokeChars?: string[];
  strokeRules?: StarterStrokeRule[];
  phrases?: { hz: string; py: string; hv: string; vi: string }[];
  quiz: StarterQuizItem[];
}

export const STARTER_LESSON_ID = (day: number) => `starter-${day}`;

export const STARTER_DAYS: StarterDay[] = [
  {
    day: 1,
    id: "starter-1",
    title: "4 Thanh điệu, Thanh nhẹ & 3 quy tắc biến điệu",
    subtitle: "Nền móng quan trọng số 1: đúng thanh điệu người bản xứ mới hiểu",
    badge: "Ngày 1 · Thanh điệu",
    minutes: 8,
    goal: "Nghe phân biệt được 4 thanh + thanh nhẹ và đọc đúng 你好 (ní hǎo), 不是 (bú shì), 一个 (yí gè).",
    notes: [
      {
        heading: "4 thanh chính + 1 thanh nhẹ (thang cao độ 5 bậc Chao)",
        points: [
          "Thanh 1 (mā · 55): Cao và giữ đều như ngân nga nốt cao — đừng để tụt giọng ở cuối.",
          "Thanh 2 (má · 35): Đi từ trung bình vút lên cao như câu hỏi ngạc nhiên “Hả?”.",
          "Thanh 3 (mǎ · 214): Trầm xuống đáy rồi hơi nhích lên. Khi ghép từ, thường chỉ đọc nửa trầm xuống (nửa thanh 3).",
          "Thanh 4 (mà · 51): Rơi nhanh, dứt khoát từ cao xuống thấp như ra lệnh “Đi!” (không gằn tắc cổ như dấu nặng tiếng Việt).",
          "Thanh nhẹ (ma): Đọc ngắn, nhẹ, thả lỏng hơi (thường gặp ở trợ từ 吗, 呢, 的, 了 hoặc âm lặp 妈妈 māma).",
        ],
      },
      {
        heading: "3 quy tắc biến điệu bắt buộc phải nhớ từ ngày đầu",
        points: [
          "Hai thanh 3 đi liền (3 + 3 → 2 + 3): 你好 viết nǐ hǎo nhưng đọc là ní hǎo; 很好 đọc là hén hǎo.",
          "Chữ 不 (bù): Đứng trước thanh 4 đổi thành thanh 2 (bú) → 不是 đọc bú shì, 不要 đọc bú yào. Trước thanh 1, 2, 3 giữ nguyên bù.",
          "Chữ 一 (yī): Đếm số đọc yī; trước thanh 4 đọc yí (一个 yí gè); trước thanh 1, 2, 3 đọc yì (一天 yì tiān).",
        ],
      },
    ],
    sounds: [
      { py: "mā", syllableKey: "ma", tone: 1, hz: "妈", vi: "Thanh 1 (55) · mẹ" },
      { py: "má", syllableKey: "ma", tone: 2, hz: "麻", vi: "Thanh 2 (35) · cây gai, tê" },
      { py: "mǎ", syllableKey: "ma", tone: 3, hz: "马", vi: "Thanh 3 (214) · con ngựa" },
      { py: "mà", syllableKey: "ma", tone: 4, hz: "骂", vi: "Thanh 4 (51) · mắng" },
      { py: "hǎo", syllableKey: "hao", tone: 3, hz: "好", vi: "Tốt, khỏe (你好 → ní hǎo)" },
      { py: "bù", syllableKey: "bu", tone: 4, hz: "不", vi: "Đứng lẻ đọc bù (ghép 不是 → bú shì)" },
      { py: "yī", syllableKey: "yi", tone: 1, hz: "一", vi: "Số 1 (一个 → yí gè)" },
      { py: "shì", syllableKey: "shi", tone: 4, hz: "是", vi: "Là, đúng (thanh 4 dứt khoát)" },
    ],
    quiz: [
      {
        q: "Nghe âm mẫu và chọn đúng thanh điệu của âm “ma”:",
        audio: { syllableKey: "ma", tone: 1, hz: "妈" },
        options: ["mā (Thanh 1 – cao bằng)", "má (Thanh 2 – đi lên)", "mǎ (Thanh 3 – trầm xuống)", "mà (Thanh 4 – rơi mạnh)"],
        answer: 0,
        explain: "Âm giữ cao và phẳng đều từ đầu tới cuối là Thanh 1: mā (妈 – mẹ).",
      },
      {
        q: "Nghe âm mẫu và chọn đúng thanh điệu của âm “ma”:",
        audio: { syllableKey: "ma", tone: 4, hz: "骂" },
        options: ["mā (Thanh 1)", "má (Thanh 2)", "mǎ (Thanh 3)", "mà (Thanh 4)"],
        answer: 3,
        explain: "Âm rơi nhanh và dứt khoát từ cao xuống thấp là Thanh 4: mà (骂 – mắng).",
      },
      {
        q: "Khi nói “你好” (viết Pinyin: nǐ hǎo), người bản xứ phát âm thực tế thế nào?",
        options: ["nǐ hǎo (giữ nguyên hai thanh 3)", "ní hǎo (âm đầu biến thành thanh 2)", "nì hǎo (âm đầu biến thành thanh 4)", "nī hǎo (âm đầu biến thành thanh 1)"],
        answer: 1,
        explain: "Quy tắc biến điệu 3 + 3 → 2 + 3: hai thanh 3 đi liền thì âm đầu đọc thành thanh 2 (ní hǎo), nhưng khi viết Pinyin vẫn giữ nǐ hǎo.",
      },
      {
        q: "Cụm “不是” (không phải, gốc là bù + shì) được đọc đúng là:",
        options: ["bù shì", "bú shì", "bǔ shì", "bū shì"],
        answer: 1,
        explain: "Theo sau 不 (bù) là thanh 4 (shì), nên 不 biến điệu lên thanh 2 → bú shì.",
      },
      {
        q: "Chữ “一” trong “一个” (một cái, theo sau là thanh 4 gè) đọc thanh mấy?",
        options: ["yī gè (thanh 1)", "yí gè (thanh 2)", "yǐ gè (thanh 3)", "yì gè (thanh 4)"],
        answer: 1,
        explain: "Trước thanh 4, chữ 一 đổi sang thanh 2 → yí gè; còn trước thanh 1, 2, 3 thì đổi sang thanh 4 (vd: 一天 yì tiān).",
      },
    ],
  },
  {
    day: 2,
    id: "starter-2",
    title: "Nguyên âm đơn & Cặp âm bật hơi b/p · d/t · g/k",
    subtitle: "Sửa ngay lỗi đọc b thành “bờ” và d thành “đờ” của người Việt",
    badge: "Ngày 2 · Bật hơi",
    minutes: 8,
    goal: "Phát âm chuẩn 6 nguyên âm đơn (a, o, e, i, u, ü) và phân biệt rõ luồng hơi của b/p, d/t, g/k.",
    diagram: "aspirated",
    notes: [
      {
        heading: "3 nguyên âm người Việt hay đọc lệch nhất: e, o, ü",
        points: [
          "e: KHÔNG đọc là “e” Việt! Khi đứng một mình (鹅 é, 饿 è, 喝 hē), đọc giống “ơ / ưa” kéo nhẹ về cuống họng.",
          "o: Khi ghép với b, p, m, f (bo, po, mo, fo) đọc tròn môi gần “uô” (bō ≈ puô).",
          "ü: Lưỡi ở vị trí “i” nhưng môi chúm tròn như huýt sáo (鱼 yú – cá).",
        ],
      },
      {
        heading: "Quy luật vàng Bật hơi: b ≠ bờ, d ≠ đờ!",
        points: [
          "b vs p: b đọc như “p” tiếng Việt không bật hơi (爸 bà ≈ pa); p là “p” bật mạnh luồng hơi làm bay tờ giấy trước miệng (怕 pà).",
          "d vs t: d đọc như “t” tiếng Việt (大 dà ≈ ta); t đọc như “th” bật hơi mạnh (他 tā ≈ tha).",
          "g vs k: g đọc như “c/k” tiếng Việt (哥 gē ≈ cưa); k đọc như “kh” bật mạnh luồng hơi từ cuống lưỡi (喝 hē vs 科 kē).",
        ],
      },
    ],
    sounds: [
      { py: "bā", syllableKey: "ba", tone: 1, hz: "八", vi: "Số 8 (giống “pa” không bật hơi)" },
      { py: "pā", syllableKey: "pa", tone: 1, hz: "啪", vi: "Tiếng nổ “pốp” (bật hơi mạnh!)" },
      { py: "dà", syllableKey: "da", tone: 4, hz: "大", vi: "To, lớn (giống “ta” thanh 4)" },
      { py: "tā", syllableKey: "ta", tone: 1, hz: "他", vi: "Anh ấy (giống “tha” bật hơi)" },
      { py: "gē", syllableKey: "ge", tone: 1, hz: "哥", vi: "Anh trai (đọc gần “cưa”)" },
      { py: "kē", syllableKey: "ke", tone: 1, hz: "科", vi: "Khoa học (bật hơi mạnh từ họng)" },
      { py: "è", syllableKey: "e", tone: 4, hz: "饿", vi: "Đói bụng (e đọc gần “ơ” thanh 4)" },
      { py: "yú", syllableKey: "yu", tone: 2, hz: "鱼", vi: "Con cá (âm tròn môi ü)" },
    ],
    quiz: [
      {
        q: "Chữ “爸” (bà – bố) trong tiếng Trung phát âm phụ âm đầu gần giống âm nào của tiếng Việt?",
        options: ["Âm “b” trong “bà ngoại”", "Âm “p” không bật hơi (như “pa”)", "Âm “p” bật hơi thật mạnh", "Âm “ph” trong “phở”"],
        answer: 1,
        explain: "Tiếng Trung không có âm hữu thanh rung dây thanh như “bờ” tiếng Việt; b là âm môi không bật hơi giống “p” nhẹ.",
      },
      {
        q: "Để kiểm tra mình đã đọc đúng nhóm p, t, k chưa, mẹo đơn giản nhất là gì?",
        options: ["Đặt tay lên đỉnh đầu", "Đặt tờ giấy mỏng cách miệng 5 cm — đọc p, t, k giấy phải bay mạnh", "Chu tròn môi hết cỡ", "Cong ngược đầu lưỡi lên vòm miệng"],
        answer: 1,
        explain: "p, t, k là các âm bật hơi (aspirated): luồng hơi thoát ra mạnh làm tờ giấy trước miệng rung/bay rõ rệt.",
      },
      {
        q: "Nghe âm mẫu và chọn đúng phiên âm Pinyin:",
        audio: { syllableKey: "ta", tone: 1, hz: "他" },
        options: ["dā", "tā", "gā", "kā"],
        answer: 1,
        explain: "Âm đầu lưỡi có luồng hơi bật mạnh rõ rệt ở Thanh 1 là tā (他 – anh ấy).",
      },
      {
        q: "Nguyên âm “e” trong các từ 喝 (hē – uống), 饿 (è – đói) được đọc gần âm nào nhất?",
        options: ["Âm “e” trong “em bé”", "Âm “ơ / ưa” mở từ cuống họng", "Âm “i” trong “đi”", "Âm “u” trong “thu”"],
        answer: 1,
        explain: "Nguyên âm đơn e đọc gần “ơ / ưa” (hē ≈ hưa/hơ, è ≈ ơ dứt khoát), chỉ khi đi trong ie, üe mới đọc là “ê”.",
      },
      {
        q: "Phụ âm “d” trong “大” (dà – to lớn) đọc gần âm nào của tiếng Việt?",
        options: ["Âm “đ” trong “đi đâu”", "Âm “t” trong “ta” (không bật hơi)", "Âm “th” trong “tha”", "Âm “tr” trong “tre”"],
        answer: 1,
        explain: "d trong Pinyin tương ứng âm “t” không bật hơi của tiếng Việt (dà đọc dứt khoát như “ta” ở thanh 4).",
      },
    ],
  },
  {
    day: 3,
    id: "starter-3",
    title: "Nhóm mặt lưỡi j · q · x & Quy tắc giấu dấu hai chấm của ü",
    subtitle: "Giải mã vì sao viết ju, qu, xu nhưng tuyệt đối không đọc là “chu, khu, xu”!",
    badge: "Ngày 3 · j q x & ü",
    minutes: 8,
    goal: "Đặt đúng đầu lưỡi hạ dưới răng cho j, q, x và đọc chuẩn ju, qu, xu, lü, nü.",
    diagram: "jqx",
    compareDiagram: "round_u",
    notes: [
      {
        heading: "Cách đặt lưỡi chuẩn cho j · q · x",
        points: [
          "Đầu lưỡi HẠ XUỐNG chạm mặt sau răng cửa dưới (ngược hẳn với zh, ch, sh là cong đầu lưỡi lên trên!).",
          "j: Mặt lưỡi nâng sát ngạc cứng, không bật hơi (鸡 jī – con gà).",
          "q: Giống hệt vị trí của j nhưng BẬT HƠI thật mạnh (七 qī – số 7, 去 qù – đi).",
          "x: Mặt lưỡi nâng cao tạo khe xát êm và trong (西 xī – phía tây, 谢谢 xièxie).",
        ],
      },
      {
        heading: "Quy tắc vàng: j, q, x, y gặp ü thì BỎ dấu hai chấm!",
        points: [
          "j, q, x KHÔNG BAO GIỜ ghép với âm “u” thường — chúng chỉ ghép với “ü”.",
          "Vì vậy khi viết Pinyin người ta lược bỏ hai dấu chấm cho gọn: ju = jü, qu = qü, xu = xü, yu = yü!",
          "Ví dụ: 去 viết là qù nhưng phải chúm tròn môi đọc là “qǜ” (không đọc là “khu” hay “chu”).",
          "Ngược lại, l và n ghép được với cả u lẫn ü nên BẮT BUỘC giữ hai dấu chấm để khỏi nhầm: 路 lù (con đường) ≠ 绿 lǜ (màu xanh); 怒 nù (giận) ≠ 女 nǚ (phụ nữ). Khi gõ bàn phím dùng chữ v thay cho ü (lv4 = lǜ, nv3 = nǚ).",
        ],
      },
    ],
    sounds: [
      { py: "jī", syllableKey: "ji", tone: 1, hz: "鸡", vi: "Con gà (mặt lưỡi, không bật hơi)" },
      { py: "qī", syllableKey: "qi", tone: 1, hz: "七", vi: "Số 7 (mặt lưỡi + bật hơi mạnh)" },
      { py: "xī", syllableKey: "xi", tone: 1, hz: "西", vi: "Phía tây (mặt lưỡi xát êm)" },
      { py: "jū", syllableKey: "ju", tone: 1, hz: "居", vi: "Cư trú (viết ju, đọc tròn môi jü)" },
      { py: "qù", syllableKey: "qu", tone: 4, hz: "去", vi: "Đi (viết qù, bật hơi + tròn môi qǜ)" },
      { py: "xué", syllableKey: "xue", tone: 2, hz: "学", vi: "Học (viết xué, đọc tròn môi xüé)" },
      { py: "nǚ", syllableKey: "nv", tone: 3, hz: "女", vi: "Nữ giới (giữ dấu ü, gõ bàn phím: nv3)" },
      { py: "lǜ", syllableKey: "lv", tone: 4, hz: "绿", vi: "Màu xanh lá (giữ dấu ü, gõ: lv4)" },
    ],
    quiz: [
      {
        q: "Khi phát âm nhóm j, q, x, đầu lưỡi của bạn đặt ở đâu?",
        options: ["Cong ngược lên chạm vòm miệng trên", "Hạ xuống chạm nhẹ mặt sau răng cửa dưới, mặt lưỡi nâng cao", "Thè ra giữa hai hàm răng", "Rụt sâu về cuống họng"],
        answer: 1,
        explain: "j, q, x là âm mặt lưỡi: đầu lưỡi luôn hạ ở sau răng cửa dưới, chỉ có lưng/mặt lưỡi nâng lên sát ngạc cứng.",
      },
      {
        q: "Nguyên âm trong các từ 去 (qù – đi) và 学 (xué – học) thực chất là âm gì?",
        options: ["Âm u thường (như trong “tu”)", "Âm tròn môi ü (qǜ, xüé) nhưng được viết lược bỏ dấu hai chấm", "Âm o", "Âm ư tiếng Việt"],
        answer: 1,
        explain: "Sau j, q, x và y, chữ ü luôn lược bỏ dấu hai chấm khi viết (ju, qu, xu, yu), nhưng khi đọc bắt buộc giữ tròn môi âm ü.",
      },
      {
        q: "Để gõ chữ 女 (nǚ) hoặc 绿 (lǜ) trên bộ gõ tiếng Trung máy tính/điện thoại, ta gõ phím chữ cái nào thay cho “ü”?",
        options: ["Phím u", "Phím v (nv, lv)", "Phím y", "Phím w"],
        answer: 1,
        explain: "Mọi bộ gõ Pinyin đều quy ước phím “v” đại diện cho “ü” khi đi sau n và l: gõ nv → 女, gõ lv → 绿.",
      },
      {
        q: "Nghe âm mẫu và chọn đúng phiên âm:",
        audio: { syllableKey: "qi", tone: 1, hz: "七" },
        options: ["jī (không bật hơi)", "qī (bật hơi mạnh)", "xī (âm xát)", "zhī (cong lưỡi)"],
        answer: 1,
        explain: "Âm mặt lưỡi đi kèm luồng hơi bật mạnh ở Thanh 1 là qī (七 – số 7).",
      },
      {
        q: "Cặp từ nào dưới đây khác nhau giữa âm “u” thường và âm tròn môi “ü”?",
        options: ["ju và qu", "lù (路 – đường) và lǜ (绿 – xanh lá)", "yu và xu", "bu và pu"],
        answer: 1,
        explain: "Phụ âm l ghép được với cả u (lù) và ü (lǜ), nên lǜ bắt buộc giữ nguyên hai dấu chấm trên đầu.",
      },
    ],
  },
  {
    day: 4,
    id: "starter-4",
    title: "Đầu lưỡi thẳng z · c · s vs Cong lưỡi zh · ch · sh · r",
    subtitle: "Vượt qua cặp âm dễ nhầm số 1 của người Việt nhờ sơ đồ vị trí lưỡi",
    badge: "Ngày 4 · Thẳng vs Cong",
    minutes: 9,
    goal: "Phân biệt dứt điểm z/zh, c/ch, s/sh và hiểu âm “-i” đặc biệt trong zi/ci/si/zhi/chi/shi/ri.",
    diagram: "zhchsh",
    compareDiagram: "zcs",
    notes: [
      {
        heading: "Khác biệt cốt lõi chỉ nằm ở 1 cm đầu lưỡi!",
        points: [
          "Nhóm THẲNG (z · c · s): Đầu lưỡi duỗi thẳng chạm mặt sau răng cửa. z không bật hơi (字 zì), c bật hơi mạnh (次 cì), s xát nhẹ như “x” Việt (四 sì – số 4).",
          "Nhóm CONG (zh · ch · sh · r): Quặt đầu lưỡi lùi vào ngạc cứng phía trên! zh không bật hơi (知 zhī), ch bật hơi mạnh (吃 chī – ăn), sh trầm dày (十 shí – số 10), r mềm không rung lưỡi (日 rì – ngày).",
        ],
      },
      {
        heading: "Cẩn thận bẫy chữ “i” đi sau z/c/s và zh/ch/sh/r!",
        points: [
          "Chữ “i” trong zi, ci, si, zhi, chi, shi, ri KHÔNG đọc là “i” (như trong bi, mi)!",
          "Nó là nguyên âm đầu lưỡi “ư” kéo dài từ chính vị trí lưỡi vừa phát phụ âm:四 (sì) đọc gần “xư” thanh 4, 十 (shí) đọc gần “sứ/trứ” cong lưỡi thanh 2!",
        ],
      },
    ],
    sounds: [
      { py: "zì", syllableKey: "zi", tone: 4, hz: "字", vi: "Chữ viết (lưỡi thẳng + âm “ư”)" },
      { py: "zhī", syllableKey: "zhi", tone: 1, hz: "知", vi: "Biết (cong lưỡi + không bật hơi)" },
      { py: "cì", syllableKey: "ci", tone: 4, hz: "次", vi: "Lần (lưỡi thẳng + bật hơi mạnh)" },
      { py: "chī", syllableKey: "chi", tone: 1, hz: "吃", vi: "Ăn (cong lưỡi + bật hơi mạnh)" },
      { py: "sì", syllableKey: "si", tone: 4, hz: "四", vi: "Số 4 (lưỡi thẳng, gần “xư” thanh 4)" },
      { py: "shí", syllableKey: "shi", tone: 2, hz: "十", vi: "Số 10 (cong lưỡi, thanh 2 đi lên)" },
      { py: "sān", syllableKey: "san", tone: 1, hz: "三", vi: "Số 3 (lưỡi thẳng)" },
      { py: "shān", syllableKey: "shan", tone: 1, hz: "山", vi: "Ngọn núi (cong lưỡi)" },
    ],
    quiz: [
      {
        q: "Chữ “i” trong các âm tiết sì (四 – số 4) và shí (十 – số 10) được phát âm thế nào?",
        options: ["Đọc là “i” dẹt miệng giống hệt chữ “đi” tiếng Việt", "Giữ nguyên vị trí lưỡi của phụ âm trước, phát âm gần giống “ư”", "Đọc thành “u” tròn môi", "Câm không phát âm"],
        answer: 1,
        explain: "Sau 7 phụ âm z, c, s, zh, ch, sh, r, chữ i biểu thị nguyên âm đầu lưỡi (nghe gần âm “ư”), tuyệt đối không bè miệng đọc “i”.",
      },
      {
        q: "Đâu là sự khác nhau giữa c (trong 次 cì) và ch (trong 吃 chī)?",
        options: ["c bật hơi còn ch không bật hơi", "Cả hai đều bật hơi mạnh, nhưng c đặt đầu lưỡi thẳng sau răng còn ch cong đầu lưỡi lên ngạc cứng", "Giống hệt nhau", "c tròn môi còn ch mím môi"],
        answer: 1,
        explain: "Cả c và ch đều là âm bật hơi mạnh; điểm phân biệt duy nhất là c đầu lưỡi thẳng còn ch đầu lưỡi cong lên.",
      },
      {
        q: "Nghe âm mẫu và chọn đúng từ:",
        audio: { syllableKey: "chi", tone: 1, hz: "吃" },
        options: ["zǐ (lưỡi thẳng, không bật hơi)", "cī (lưỡi thẳng, bật hơi)", "zhī (cong lưỡi, không bật hơi)", "chī (cong lưỡi, bật hơi mạnh – 吃 ăn)"],
        answer: 3,
        explain: "Âm cong lưỡi trầm kèm luồng hơi bật mạnh ở Thanh 1 là chī (吃 – ăn).",
      },
      {
        q: "Nghe âm mẫu và phân biệt giữa sān (三 – số 3) và shān (山 – núi):",
        audio: { syllableKey: "shan", tone: 1, hz: "山" },
        options: ["sān (三 – đầu lưỡi thẳng)", "shān (山 – đầu lưỡi cong)", "xān (không tồn tại trong Pinyin)", "cān (餐 – bữa ăn)"],
        answer: 1,
        explain: "Âm xát dày có cộng hưởng cong lưỡi rõ rệt là shān (山 – ngọn núi).",
      },
      {
        q: "Để phân biệt “四” (sì – số 4) và “十” (shí – số 10) khi nói giá tiền, cần chú ý đồng thời hai yếu tố nào?",
        options: ["Chỉ cần nói thật nhanh", "sì: lưỡi thẳng + Thanh 4 rơi xuống; shí: cong lưỡi + Thanh 2 đi lên", "Đọc giống nhau ngữ cảnh tự hiểu", "Đều cong lưỡi hết"],
        answer: 1,
        explain: "四 (sì: thẳng + thanh 4) và 十 (shí: cong + thanh 2) khác nhau cả vị trí lưỡi lẫn chiều thanh điệu!",
      },
    ],
  },
  {
    day: 5,
    id: "starter-5",
    title: "Vận mẫu mũi -n vs -ng & Bài thi Tốt nghiệp Pinyin",
    subtitle: "Khép lại toàn bộ hệ thống phiên âm để tự đọc được mọi từ trong từ điển",
    badge: "Ngày 5 · Tốt nghiệp Pinyin",
    minutes: 9,
    goal: "Phân biệt chuẩn âm mũi trước (-n) và âm mũi sau (-ng), nắm quy tắc đánh dấu thanh và tốt nghiệp Pinyin.",
    notes: [
      {
        heading: "Âm mũi trước (-n) vs Âm mũi sau (-ng)",
        points: [
          "Kết thúc bằng -n (an, en, in, ian, uan, ün): Khi kết thúc âm, ĐẦU LƯỠI chạm lên lợi răng trên để khép hơi (giống “an, ân, in” tiếng Việt).",
          "Kết thúc bằng -ng (ang, eng, ing, iang, uang, ong): Đầu lưỡi hạ thấp, GỐC LƯỠI nâng lên và khoang miệng mở rộng vang hơn (ang mở rộng hơn an; eng ≈ âng; ing ≈ inh; ong ≈ ung).",
          "Lưu ý viết tắt: iu = iou (六 liù), ui = uei (对 duì), un = uen (问 wèn).",
        ],
      },
      {
        heading: "Câu thần chú đặt dấu thanh điệu: “Có a tìm a, không a tìm o/e, i–u đi liền đánh chữ sau”",
        points: [
          "Ưu tiên nguyên âm mở miệng rộng nhất theo thứ tự: a → o → e → i / u / ü (vd: hǎo đánh trên a, lèi đánh trên e).",
          "Riêng cặp iu và ui đi liền nhau thì dấu thanh luôn đặt ở chữ đứng SAU: liù (đánh trên u), guì (đánh trên i).",
        ],
      },
    ],
    sounds: [
      { py: "ān", syllableKey: "an", tone: 1, hz: "安", vi: "Bình an (-n đầu lưỡi chạm lợi trên)" },
      { py: "āng", syllableKey: "ang", tone: 1, hz: "肮", vi: "Bẩn (-ng mở rộng họng, vang sâu)" },
      { py: "xīn", syllableKey: "xin", tone: 1, hz: "心", vi: "Trái tim (âm mũi trước -in)" },
      { py: "xīng", syllableKey: "xing", tone: 1, hz: "星", vi: "Ngôi sao (âm mũi sau -ing ≈ inh)" },
      { py: "mén", syllableKey: "men", tone: 2, hz: "门", vi: "Cánh cửa (-en ≈ ân)" },
      { py: "méng", syllableKey: "meng", tone: 2, hz: "盟", vi: "Đồng minh (-eng ≈ âng)" },
      { py: "liù", syllableKey: "liu", tone: 4, hz: "六", vi: "Số 6 (iu = iou, dấu đặt ở chữ sau)" },
      { py: "duì", syllableKey: "dui", tone: 4, hz: "对", vi: "Đúng (ui = uei, dấu đặt ở chữ sau)" },
    ],
    quiz: [
      {
        q: "Khi kết thúc một âm có đuôi “-n” (như 安 ān, 心 xīn), lưỡi ở vị trí nào?",
        options: ["Đầu lưỡi chạm nhẹ lên lợi răng trên", "Lưỡi rụt sâu xuống họng, miệng há to", "Hai môi mím chặt lại", "Đầu lưỡi cong ngược vào giữa ngạc cứng"],
        answer: 0,
        explain: "Âm mũi trước -n luôn kết thúc bằng động tác đầu lưỡi chạm lợi răng trên; còn -ng mới hạ đầu lưỡi và mở rộng cuống họng.",
      },
      {
        q: "Âm tiết “ui” trong từ 对 (duì – đúng) là viết gọn của tổ hợp nào?",
        options: ["u + a + i", "u + e + i (nên khi đọc thanh 3, 4 nghe thoáng có âm ê ở giữa: du-ây)", "u + o + i", "ü + i"],
        answer: 1,
        explain: "Ba vần viết gọn quan trọng trong Pinyin là: iu = iou, ui = uei, un = uen.",
      },
      {
        q: "Theo quy tắc đặt dấu thanh, âm tiết “gui” ở Thanh 4 được viết đúng là:",
        options: ["gùi (đặt trên u)", "guì (i–u đi liền đặt dấu ở chữ đứng sau)", "gúi", "guī"],
        answer: 1,
        explain: "Với cặp iu và ui, dấu thanh luôn đặt trên nguyên âm đứng sau: liù, guì, duì.",
      },
      {
        q: "Nghe âm mẫu và chọn đúng phiên âm:",
        audio: { syllableKey: "xing", tone: 1, hz: "星" },
        options: ["xīn (心 – tim)", "xīng (星 – ngôi sao)", "xī (西 – tây)", "qīng (青 – xanh)"],
        answer: 1,
        explain: "Âm mặt lưỡi xát êm kết hợp vần mũi sau vang mở (-ing) ở Thanh 1 là xīng (星 – ngôi sao).",
      },
      {
        q: "Tổng kết Pinyin: từ nào dưới đây phát âm SAI nếu đọc mặt chữ kiểu tiếng Việt?",
        options: [
          "Tất cả các phương án dưới đây đều là bẫy phải nhớ!",
          "去 (qù) phải đọc tròn môi âm ü chứ không đọc “khu”",
          "爸 (bà) đọc âm môi không bật hơi như “pa” chứ không đọc “bà”",
          "十 (shí) cong lưỡi đọc âm đầu lưỡi “ư” chứ không đọc “si”",
        ],
        answer: 0,
        explain: "Chúc mừng! Nhớ rõ 3 chiếc bẫy kinh điển (b/d/g bật hơi, j/q/x + ü ẩn chấm, z/zh + -i đọc “ư”) là bạn đã nắm trọn cốt lõi Pinyin!",
      },
    ],
  },
  {
    day: 6,
    id: "starter-6",
    title: "8 Nét chữ Hán cơ bản & 7 Quy tắc Bút thuận",
    subtitle: "Hiểu cấu tạo ô vuông để nhìn chữ lạ nào cũng biết viết từ nét nào trước",
    badge: "Ngày 6 · Chữ Hán & Bút thuận",
    minutes: 10,
    goal: "Nhận diện 8 nét cơ bản, thuộc 7 quy tắc bút thuận vàng và tự tay viết đúng 10 chữ Hán nền tảng.",
    notes: [
      {
        heading: "8 nét cơ bản hội tụ trong chữ 永 (Vĩnh – vĩnh cửu)",
        points: [
          "1. Chấm (丶 diǎn): đặt bút nhẹ rồi ấn xuống (vd: 六, 主).",
          "2. Ngang (一 héng): kéo từ trái sang phải (vd: 一, 二, 三).",
          "3. Sổ (丨 shù): kéo thẳng từ trên xuống dưới (vd: 十, 中).",
          "4. Phẩy (丿 piě): kéo xiên từ trên phải xuống dưới trái, vuốt nhọn đuôi (vd: 人, 大).",
          "5. Mác (㇏ nà): kéo xiên từ trên trái xuống dưới phải, nhấn chân mác (vd: 人, 木).",
          "6. Hất (㇀ tí): hất chéo từ dưới trái lên trên phải.",
          "7. Gập (𠃍 zhé): chuyển hướng vuông góc trong một nét liền (vd: 口, 日).",
          "8. Móc (亅 gōu): cuối nét sổ/ngang đá nhẹ mũi bút lên (vd: 小, 水, 月).",
        ],
      },
      {
        heading: "Vì sao phải viết đúng thứ tự nét (bút thuận)?",
        points: [
          "Chữ cân đối tự nhiên trong ô vuông 米字格, tốc độ viết tay nhanh gấp đôi.",
          "Nhận diện chữ viết tay/chữ thảo của người Trung và tra chữ viết tay trên từ điển điện thoại chính xác 100%.",
        ],
      },
    ],
    sounds: [],
    strokeChars: ["十", "人", "口", "日", "月", "水", "火", "木", "中", "国"],
    strokeRules: [
      { ruleZh: "先横后竖", ruleVi: "1. Ngang trước, sổ sau", desc: "Viết nét ngang từ trái qua phải rồi mới kéo nét sổ cắt xuống.", exampleHz: "十", exampleVi: "thập · số 10" },
      { ruleZh: "先撇后捺", ruleVi: "2. Phẩy trước, mác sau", desc: "Nét xiên sang trái (丿) luôn viết trước nét xiên sang phải (㇏).", exampleHz: "人", exampleVi: "nhân · con người" },
      { ruleZh: "从上到下", ruleVi: "3. Trên trước, dưới sau", desc: "Các phần nằm ở tầng trên viết trước, tầng dưới viết sau.", exampleHz: "三", exampleVi: "tam · số 3" },
      { ruleZh: "从左到右", ruleVi: "4. Trái trước, phải sau", desc: "Chữ ghép trái – phải luôn viết bộ bên trái trước rồi tới bên phải.", exampleHz: "好", exampleVi: "hảo · tốt (女 trước 子 sau)" },
      { ruleZh: "先外后内", ruleVi: "5. Ngoài trước, trong sau", desc: "Khung bao chưa khép kín thì viết khung ngoài trước rồi điền ruột bên trong.", exampleHz: "月", exampleVi: "nguyệt · mặt trăng / tháng" },
      { ruleZh: "先里头后封口", ruleVi: "6. Vào nhà trước, đóng cửa sau", desc: "Với khung bao kín 4 mặt (囗), viết khung 3 mặt → viết hết phần bên trong → nét ngang đáy đóng cửa cuối cùng!", exampleHz: "国", exampleVi: "quốc · đất nước" },
      { ruleZh: "先中间后两边", ruleVi: "7. Giữa trước, hai bên sau", desc: "Chữ đối xứng có trục dọc chính giữa thì viết trục giữa trước để căn tâm rồi mới điểm hai bên.", exampleHz: "水", exampleVi: "thủy · nước" },
    ],
    quiz: [
      {
        q: "Khi viết chữ “十” (thập – số 10), thứ tự nét đúng là gì?",
        options: ["Nét sổ (丨) trước, nét ngang (一) sau", "Nét ngang (一) từ trái sang phải trước, nét sổ (丨) từ trên xuống dưới sau", "Viết từ dưới kéo ngược lên trên", "Viết nét nào trước cũng được"],
        answer: 1,
        explain: "Quy tắc số 1 (先横后竖): Ngang trước, sổ sau.",
      },
      {
        q: "Với các chữ có khung bao kín 4 mặt như “口” (khẩu), “日” (nhật), “国” (quốc), nét ngang ở đáy dưới cùng được viết lúc nào?",
        options: ["Viết đầu tiên để làm bệ đỡ", "Viết ngay sau nét sổ trái", "Viết CUỐI CÙNG sau khi đã viết xong toàn bộ phần bên trong (vào trước đóng sau)", "Viết từ phải sang trái"],
        answer: 2,
        explain: "Quy tắc số 6 (先里头后封口): Vào nhà trước, đóng cửa sau — nét ngang đáy luôn là nét khép khung cuối cùng.",
      },
      {
        q: "Chữ “水” (thủy – nước) và “小” (tiểu – nhỏ) có cấu trúc đối xứng hai bên trục dọc, ta viết phần nào trước?",
        options: ["Bên trái → giữa → bên phải", "Trục sổ móc ở chính giữa trước, rồi mới viết bên trái và bên phải", "Bên phải → bên trái → giữa", "Từ dưới lên trên"],
        answer: 1,
        explain: "Quy tắc số 7 (先中间后两边): Giữa trước, hai bên sau giúp chữ cân tâm ngay trong ô vuông.",
      },
      {
        q: "Chữ “人” (nhân – người) gồm hai nét xiên, thứ tự chuẩn là:",
        options: ["Nét phẩy (丿 xiên trái) trước, nét mác (㇏ xiên phải) sau", "Nét mác trước, nét phẩy sau", "Hai nét kéo từ dưới chân lên đỉnh", "Một nét gập duy nhất"],
        answer: 0,
        explain: "Quy tắc số 2 (先撇后捺): Phẩy trước, mác sau.",
      },
      {
        q: "Trong một nét ngang chuẩn của chữ Hán, bút luôn đi theo chiều nào?",
        options: ["Từ phải sang trái", "Từ trái sang phải", "Từ dưới lên trên", "Tùy tay thuận"],
        answer: 1,
        explain: "Nét ngang (一) trong chữ Hán luôn kéo từ trái sang phải; nét sổ (丨) luôn kéo từ trên xuống dưới.",
      },
    ],
  },
  {
    day: 7,
    id: "starter-7",
    title: "Ghép câu đầu tiên: Chào hỏi, Đếm 1–10 & Tự giới thiệu",
    subtitle: "Tự tin mở lời bằng tiếng Trung và sẵn sàng bước vào HSK 1 · Bài 1",
    badge: "Ngày 7 · Mở lời đầu tiên",
    minutes: 10,
    goal: "Nói trôi chảy 8 câu giao tiếp sinh tồn đầu tiên, đếm 1–10 và hiểu trật tự câu S + V + O tiếng Trung.",
    notes: [
      {
        heading: "Tin vui cho người Việt: Trật tự câu cơ bản giống tiếng Việt tới 80%!",
        points: [
          "Cấu trúc cốt lõi là Chủ ngữ + Động từ + Tân ngữ: 我爱你 (Wǒ ài nǐ = Tôi yêu bạn), 我是越南人 (Wǒ shì Yuènánrén = Tôi là người Việt Nam).",
          "Nhớ thêm âm Hán Việt làm mỏ neo: 越 (Việt) + 南 (Nam) + 人 (nhân = người) → 越南人 = người Việt Nam!",
          "Một điểm khác tiếng Việt cần nhớ sớm: Định ngữ chỉ sở hữu/bổ nghĩa đặt TRƯỚC danh từ (越南人 = Việt Nam + người; 我的名字 = của tôi + tên).",
        ],
      },
      {
        heading: "3 cặp câu lịch sự đi đâu cũng dùng",
        points: [
          "Chào hỏi: 你好 (Nǐ hǎo – Chào bạn) / 您好 (Nín hǎo – Chào ngài/anh/chị lịch sự, có bộ Tâm 心 ở dưới chữ 你!).",
          "Cảm ơn – Đáp lễ: 谢谢 (Xièxie – Cảm ơn) → 不客气 (Bú kèqi – Đừng khách sáo / Không có chi).",
          "Xin lỗi – Đáp lễ: 对不起 (Duìbuqǐ – Xin lỗi) → 没关系 (Méi guānxi – Không sao đâu).",
        ],
      },
    ],
    sounds: [
      { py: "yī", syllableKey: "yi", tone: 1, hz: "一", vi: "1 · nhất" },
      { py: "èr", syllableKey: "er", tone: 4, hz: "二", vi: "2 · nhị" },
      { py: "sān", syllableKey: "san", tone: 1, hz: "三", vi: "3 · tam" },
      { py: "sì", syllableKey: "si", tone: 4, hz: "四", vi: "4 · tứ" },
      { py: "wǔ", syllableKey: "wu", tone: 3, hz: "五", vi: "5 · ngũ" },
      { py: "liù", syllableKey: "liu", tone: 4, hz: "六", vi: "6 · lục" },
      { py: "qī", syllableKey: "qi", tone: 1, hz: "七", vi: "7 · thất" },
      { py: "bā", syllableKey: "ba", tone: 1, hz: "八", vi: "8 · bát" },
      { py: "jiǔ", syllableKey: "jiu", tone: 3, hz: "九", vi: "9 · cửu" },
      { py: "shí", syllableKey: "shi", tone: 2, hz: "十", vi: "10 · thập" },
    ],
    phrases: [
      { hz: "你好！", py: "Nǐ hǎo!", hv: "Nhĩ hảo", vi: "Xin chào! (nhớ đọc biến điệu: Ní hǎo)" },
      { hz: "您好！", py: "Nín hǎo!", hv: "Nhẫm hảo", vi: "Xin chào ngài / thầy cô / quý khách (lịch sự, kính trọng)" },
      { hz: "谢谢！", py: "Xièxie!", hv: "Tạ tạ", vi: "Cảm ơn!" },
      { hz: "不客气。", py: "Bú kèqi.", hv: "Bất khách khí", vi: "Không có chi / Đừng khách sáo. (不 trước thanh 4 đọc bú)" },
      { hz: "对不起。", py: "Duìbuqǐ.", hv: "Đối bất khởi", vi: "Xin lỗi." },
      { hz: "没关系。", py: "Méi guānxi.", hv: "Một quan hệ", vi: "Không sao đâu." },
      { hz: "我叫明安。", py: "Wǒ jiào Míng'ān.", hv: "Ngã khiếu Minh An", vi: "Tôi tên là Minh An. (Thay tên Hán Việt của bạn vào sau 我叫…)" },
      { hz: "我是越南人。", py: "Wǒ shì Yuènánrén.", hv: "Ngã thị Việt Nam nhân", vi: "Tôi là người Việt Nam." },
    ],
    quiz: [
      {
        q: "Khi ai đó nói “谢谢！” (Xièxie – Cảm ơn), bạn đáp lại tự nhiên nhất bằng câu nào?",
        options: ["对不起 (Duìbuqǐ)", "不客气 (Bú kèqi – Đừng khách sáo / Không có chi)", "再见 (Zàijiàn)", "我是越南人 (Wǒ shì Yuènánrén)"],
        answer: 1,
        explain: "谢谢 đi cặp với 不客气 (Hán Việt: bất khách khí = đừng khách sáo).",
      },
      {
        q: "Khi ai đó nói “对不起” (Duìbuqǐ – Xin lỗi), câu đáp lại “Không sao đâu” là:",
        options: ["没关系 (Méi guānxi)", "不客气 (Bú kèqi)", "您好 (Nín hǎo)", "谢谢 (Xièxie)"],
        answer: 0,
        explain: "对不起 (Xin lỗi) luôn đi cặp với 没关系 (Méi guānxi – Không sao đâu).",
      },
      {
        q: "Để nói “Tôi là người Việt Nam” đúng ngữ pháp tiếng Trung, ta sắp xếp thế nào?",
        options: ["我是人越南 (Wǒ shì rén Yuènán)", "我是越南人 (Wǒ shì Yuènánrén)", "越南人是我", "我越南人是"],
        answer: 1,
        explain: "Trong tiếng Trung, từ bổ nghĩa “Việt Nam” (越南) đứng trước danh từ “người” (人) → 越南人 (Việt Nam nhân).",
      },
      {
        q: "Chào người lớn tuổi, cấp trên hoặc khách hàng lần đầu gặp, dùng từ nào lịch sự hơn “你好”?",
        options: ["您好 (Nín hǎo – có thêm bộ Tâm 心 bên dưới thể hiện sự kính trọng)", "我好 (Wǒ hǎo)", "他好 (Tā hǎo)", "不好 (Bù hǎo)"],
        answer: 0,
        explain: "您 (nín) là đại từ ngôi thứ hai trang trọng (ngài / anh / chị / thầy cô).",
      },
      {
        q: "Dãy số Hán tự “三 · 六 · 八 · 十” lần lượt là những con số nào?",
        options: ["3 · 6 · 8 · 10", "3 · 4 · 8 · 10", "2 · 6 · 7 · 9", "3 · 9 · 8 · 10"],
        answer: 0,
        explain: "三 (tam = 3), 六 (lục = 6), 八 (bát = 8), 十 (thập = 10) — nhớ qua âm Hán Việt cực nhanh!",
      },
    ],
  },
];

/** Tìm ngày nhập môn tiếp theo chưa hoàn thành (1..7), hoặc null nếu đã xong trọn khóa 7 ngày */
export function getNextStarterDay(lessons: Record<string, LessonProgress>): StarterDay | null {
  for (const d of STARTER_DAYS) {
    if (!lessons[d.id]?.passed) return d;
  }
  return null;
}

export function countCompletedStarterDays(lessons: Record<string, LessonProgress>): number {
  return STARTER_DAYS.filter((d) => !!lessons[d.id]?.passed).length;
}
