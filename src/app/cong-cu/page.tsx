import Link from "next/link";
import type { Metadata } from "next";
import { Languages, Music4, PenTool, Search, Mic, Repeat, Calculator, AudioLines, Printer, GraduationCap, Puzzle, Sparkles, Sprout } from "lucide-react";

export const metadata: Metadata = {
  title: "Công cụ luyện tập tiếng Trung",
  description: "Bảng 400+ âm tiết pinyin, luyện thanh điệu, cặp âm dễ nhầm, số đếm, tập viết chữ Hán, từ điển 122.000 mục, shadowing và in vở ô mễ tự cách.",
};

const TOOLS = [
  { href: "/lo-trinh/nhap-mon", Icon: Sprout, title: "7 Ngày Nhập Môn từ số 0", desc: "Lộ trình cầm tay chỉ việc 7 ngày: 4 thanh điệu, âm bật hơi, sơ đồ vị trí lưỡi z/zh/j, 7 quy tắc bút thuận và 8 câu mở lời đầu tiên.", tag: "Nhập môn" },
  { href: "/cong-cu/tro-ly-ai", Icon: Sparkles, title: "Trợ lý AI chấm câu & Nhập vai", desc: "Tự đặt câu với từ vựng/ngữ pháp để Gemini AI bắt lỗi dịch từng chữ Việt → Trung, và đối thoại nhập vai giới hạn theo cấp HSK.", tag: "AI" },
  { href: "/thi-thu", Icon: GraduationCap, title: "Thi thử HSK 1–6", desc: "Đề tự sinh mô phỏng dạng bài HSK 3.0 từ cấp 1 đến cấp 6: Nghe – Đọc – Viết (có thanh bộ gõ Pinyin chọn chữ đồng âm), tính giờ như thi thật.", tag: "Thi" },
  { href: "/cong-cu/bo-thu", Icon: Puzzle, title: "Bộ thủ & Chiết tự", desc: "60 bộ thủ cốt lõi (chiếm >90% chữ HSK), biến thể ghép chữ, tên gọi tiếng Việt, mẹo nhớ nhanh và trắc nghiệm nhận diện bộ thủ.", tag: "Chữ Hán" },
  { href: "/cong-cu/bang-pinyin", Icon: Languages, title: "Bảng pinyin & phát âm", desc: "Toàn bộ 400+ âm tiết, bấm để nghe 4 thanh. Mẹo phát âm zh/ch/sh, j/q/x, ü cho người Việt và quy tắc biến điệu.", tag: "Nền tảng" },
  { href: "/cong-cu/cap-am", Icon: AudioLines, title: "Luyện cặp âm dễ nhầm", desc: "z/zh, c/ch, s/sh, j/q/x, n/l, an/ang, in/ing, u/ü — nghe và chọn đúng âm, kèm mẹo phát âm cho người Việt.", tag: "Nghe" },
  { href: "/cong-cu/so-dem", Icon: Calculator, title: "Luyện số – giờ – ngày", desc: "Số đếm, giá tiền, số điện thoại, giờ giấc, ngày tháng — câu hỏi ngẫu nhiên không giới hạn, nghe hoặc đọc.", tag: "Giao tiếp" },
  { href: "/cong-cu/luyen-thanh-dieu", Icon: Music4, title: "Luyện thanh điệu & Đo sóng âm", desc: "Thu giọng đo trực tiếp đường cao độ trên thang 5 bậc Chao (Web Audio F0) và luyện nghe 20 tổ hợp cặp thanh HSK.", tag: "Nghe & Nói" },
  { href: "/cong-cu/luyen-viet", Icon: PenTool, title: "Luyện viết chữ Hán", desc: "Xem animation thứ tự nét, viết theo nét mờ và tự kiểm tra từng nét. HSK 3.0 yêu cầu viết tay từ cấp 1.", tag: "Viết" },
  { href: "/cong-cu/tu-dien", Icon: Search, title: "Từ điển Trung – Việt", desc: "122.000+ mục từ. Tra bằng chữ Hán, pinyin (có/không dấu) hoặc tiếng Việt; xem âm Hán Việt và chiết tự.", tag: "Tra cứu" },
  { href: "/cong-cu/shadowing", Icon: Mic, title: "Shadowing – nói nhại", desc: "Nghe câu mẫu, nhại theo, ghi âm và so sánh với giọng mẫu. Có chấm điểm nhận dạng giọng nói (Chrome/Edge).", tag: "Nói" },
  { href: "/in/vo-luyen-viet?chu=你好我是学生老师朋友", Icon: Printer, title: "In vở luyện viết", desc: "Tạo vở ô 米字格 có chữ mờ để tô và thứ tự nét, in hoặc lưu PDF cho từng bài học.", tag: "Viết" },
  { href: "/on-tap", Icon: Repeat, title: "Bộ thẻ tự tạo", desc: "Dán danh sách từ giáo trình của bạn (Word, Excel, Google Docs) để tạo flashcard và ôn bằng FSRS.", tag: "Ôn tập" },
];

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 space-y-8">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Bộ công cụ NopoChin</div>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">Công cụ luyện tập</h1>
        <p className="text-muted mt-2 max-w-2xl">Luyện riêng từng kỹ năng mà người Việt hay yếu: thanh điệu, âm cong lưỡi, chữ viết và phản xạ nghe – nói.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TOOLS.map(({ href, Icon, title, desc, tag }) => (
          <Link key={href} href={href} className="card p-6 hover:shadow-lg hover:-translate-y-0.5 transition group">
            <div className="flex items-center justify-between">
              <span className="w-12 h-12 rounded-2xl grid place-items-center bg-primary text-gold"><Icon size={22} /></span>
              <span className="pill bg-gold-soft">{tag}</span>
            </div>
            <div className="text-xl font-extrabold mt-4 group-hover:text-primary transition">{title}</div>
            <p className="text-sm text-muted mt-2">{desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
