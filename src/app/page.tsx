import Link from "next/link";
import { ArrowRight, Ear, Brain, BookOpenText, PenTool, Languages, Mic, Search, Music4, AudioLines, Calculator, BarChart3, GraduationCap, Puzzle, Sparkles, Sprout, Scale, BookMarked } from "lucide-react";
import levels from "@/data/levels.json";
import { HomeProgress, ContinueButton } from "@/components/home/HomeProgress";
import { TodayPlan } from "@/components/home/TodayPlan";

export default function HomePage() {
  const total16 = levels.filter((l) => l.level <= 6).reduce((a, l) => a + l.wordCount, 0);
  const totalAll = levels.reduce((a, l) => a + l.wordCount, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 space-y-14">
      {/* HERO */}
      <section className="relative overflow-hidden rounded-[28px] bg-primary text-on-primary pattern-cloud">
        <div aria-hidden className="absolute -right-6 -top-10 han text-[220px] leading-none text-gold/10 select-none hidden md:block">学</div>
        <div className="relative grid md:grid-cols-[1.3fr_1fr] gap-8 p-7 md:p-12">
          <div className="space-y-5">
            <span className="pill bg-white/10 text-gold border border-gold/30">● Chuẩn HSK 3.0 mới nhất · Miễn phí</span>
            <h1 className="text-4xl md:text-5xl font-extrabold leading-[1.1] tracking-tight">
              Học tiếng Trung <br className="hidden md:block" />
              <span className="text-gold">nghe – nói – nhớ</span> như người bản xứ
            </h1>
            <p className="text-on-primary/80 max-w-lg">
              Lộ trình từ con số 0 đến HSK 9. Mỗi từ có âm <b className="text-gold">Hán Việt</b> giúp nhớ nhanh gấp đôi, thuật toán ôn tập
              FSRS nhắc đúng lúc sắp quên, cùng bộ công cụ luyện thanh điệu, viết chữ và shadowing.
            </p>
            <div className="flex flex-wrap gap-3">
              <ContinueButton />
              <Link href="/lo-trinh/nhap-mon" className="btn border border-white/25 text-on-primary hover:bg-white/10">
                <Sprout size={16} /> Nhập môn từ số 0 (7 ngày)
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 self-end">
            {[
              [total16.toLocaleString("vi-VN"), <>từ vựng <span className="whitespace-nowrap">HSK 1–6</span></>],
              [totalAll.toLocaleString("vi-VN"), <>từ tới <span className="whitespace-nowrap">HSK 7–9</span></>],
              ["122.000+", "mục từ điển Trung–Việt"],
              ["99%", "từ có âm Hán Việt"],
            ].map(([n, l]) => (
              <div key={typeof l === "string" ? l : String(n)} className="rounded-2xl bg-white/8 border border-white/10 p-4">
                <div className="text-xl lg:text-2xl font-extrabold text-gold whitespace-nowrap">{n}</div>
                <div className="text-xs text-on-primary/70">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <TodayPlan />

      <HomeProgress />

      {/* CHỌN NỘI DUNG */}
      <section className="space-y-5">
        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">Chọn nội dung học</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <TrackCard href="/lo-trinh" han="词" title="Từ vựng HSK" color="var(--primary)"
            desc="7 cấp, mỗi bài khoảng 10 từ: học thẻ → bài tập → mở khóa bài tiếp. Có thi vượt cấp." cta="Vào lộ trình" />
          <TrackCard href="/giao-tiep" han="说" title="Giao tiếp" color="#2471a3"
            desc="29 tình huống từ đời sống đến đàm phán B2B & hội thảo C1–C2: hội thoại, nhập vai và sắp xếp câu." cta="Luyện nói" />
          <TrackCard href="/lo-trinh/ngu-phap" han="法" title="Ngữ pháp" color="var(--gold)" iconTextClass="text-white dark:text-[#1c1510]"
            desc="110 chuyên đề HSK 1–9 (gồm 15 chuyên đề văn viết C1–C2), đối chiếu tiếng Việt và bài tự kiểm tra." cta="Học ngữ pháp" />
          <TrackCard href="/doc" han="读" title="Đọc & Nghe" color="var(--jade)" iconTextClass="text-white dark:text-[#0f241f]"
            desc="26 bài đọc phân cấp HSK 1–9 + Phòng Đọc Mở dán văn bản thật: chạm tra 122k từ & lưu FSRS 1 chạm." cta="Bắt đầu đọc" />
        </div>
      </section>

      {/* CÔNG CỤ */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">Công cụ luyện tập</h2>
          <Link href="/cong-cu" className="text-sm font-semibold text-primary inline-flex items-center gap-1">Tất cả <ArrowRight size={16} /></Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3">
          {[
            ["/lo-trinh/nhap-mon", Sprout, "7 Ngày Nhập Môn", "Lộ trình từ con số 0"],
            ["/doc/tu-nhap", BookMarked, "Phòng Đọc Mở (Immersion)", "Dán báo/tiểu thuyết tra 1 chạm"],
            ["/cong-cu/tro-ly-ai", Sparkles, "Trợ lý AI 4 Xưởng", "Đặt câu, nhập vai, dịch & luận"],
            ["/cong-cu/tu-dong-nghia", Scale, "Đồng nghĩa & Văn viết", "近义词 & nâng cấp 书面语"],
            ["/thi-thu", GraduationCap, "Thi thử HSK 1–9", "Nghe – Đọc – Viết chuẩn 3.0"],
            ["/cong-cu/luyen-thanh-dieu", Music4, "Đo Thanh điệu & Biến điệu", "Sóng âm 5 bậc & cụm 2–3 chữ"],
            ["/cong-cu/bang-pinyin", Languages, "Bảng pinyin", "Âm chuẩn Bắc Kinh cố định"],
            ["/cong-cu/cap-am", AudioLines, "Cặp âm dễ nhầm", "z/zh, s/sh, in/ing…"],
            ["/cong-cu/so-dem", Calculator, "Số – giờ – ngày", "Giá tiền, số điện thoại"],
            ["/cong-cu/luyen-viet", PenTool, "Luyện viết chữ", "Thứ tự nét, in vở"],
            ["/cong-cu/bo-thu", Puzzle, "Bộ thủ & Chiết tự", "60 bộ cốt lõi & trắc nghiệm"],
            ["/cong-cu/tu-dien", Search, "Từ điển", "122k mục Trung – Việt – Hán Việt"],
            ["/cong-cu/shadowing", Mic, "Shadowing 420 câu", "Nghe – nhại – so sánh HSK 1–9"],
            ["/thong-ke", BarChart3, "Thống kê", "Lịch học & từ khó"],
          ].map(([href, Icon, t, d]) => {
            const I = Icon as typeof Languages;
            return (
              <Link key={href as string} href={href as string} className="card p-4 hover:-translate-y-0.5 hover:shadow-md transition">
                <span className="w-10 h-10 rounded-xl grid place-items-center bg-primary-soft text-primary mb-3"><I size={20} /></span>
                <div className="font-bold">{t as string}</div>
                <div className="text-xs text-muted">{d as string}</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* PHƯƠNG PHÁP */}
      <section className="card p-6 md:p-10">
        <div className="grid md:grid-cols-[1fr_2fr] gap-8">
          <div>
            <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">Phương pháp NopoChin</div>
            <h2 className="text-3xl font-extrabold mt-2 leading-tight">4 nguyên tắc giúp bạn tiến bộ nhanh như người bản xứ</h2>
            <p className="text-muted mt-3 text-sm">Thiết kế dựa trên nghiên cứu về ghi nhớ (spaced repetition, active recall) và kinh nghiệm dạy tiếng Trung cho người Việt.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              [Ear, "Thanh điệu trước tiên", "Người bản xứ nghe thanh điệu trước khi nghe chữ. Mọi thẻ đều tô màu thanh và có luyện cặp thanh."],
              [Languages, "Hán Việt làm neo", "60–70% từ tiếng Trung có âm Hán Việt quen thuộc: 学习 = học tập. Dùng lợi thế này để nhớ nghĩa ngay."],
              [Brain, "Ôn đúng lúc sắp quên", "FSRS tính thời điểm tối ưu cho từng thẻ — ôn ít hơn mà nhớ lâu hơn kiểu học vẹt."],
              [BookOpenText, "Học trong ngữ cảnh", "Câu ví dụ, bài đọc phân cấp và shadowing để từ vựng sống trong câu, không học từ rời rạc."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Ear;
              return (
                <div key={t as string} className="rounded-2xl bg-bg p-4 border border-border">
                  <I className="text-primary" size={22} />
                  <div className="font-bold mt-2">{t as string}</div>
                  <div className="text-sm text-muted mt-1">{d as string}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="rounded-[28px] banner-night p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <div className="han text-3xl text-gold">千里之行，始于足下</div>
          <div className="banner-night-sub mt-1 text-sm">Hành trình nghìn dặm bắt đầu từ một bước chân. Bắt đầu bài đầu tiên chỉ mất 5 phút.</div>
        </div>
        <Link href="/lo-trinh/hsk/1" className="btn btn-gold">Học HSK 1 ngay <ArrowRight size={16} /></Link>
      </section>
    </div>
  );
}

function TrackCard({ href, han, title, desc, cta, color, iconTextClass = "text-white" }: { href: string; han: string; title: string; desc: string; cta: string; color: string; iconTextClass?: string }) {
  return (
    <Link href={href} className="group card p-6 relative overflow-hidden hover:shadow-lg transition">
      <div aria-hidden className="absolute -right-4 -top-6 han text-[120px] leading-none opacity-10 select-none" style={{ color }}>{han}</div>
      <span aria-hidden className={`w-14 h-14 rounded-2xl grid place-items-center han text-3xl mb-4 ${iconTextClass}`} style={{ background: color }}>{han}</span>
      <div className="text-xl font-extrabold">{title}</div>
      <p className="text-sm text-muted mt-2 min-h-[60px]">{desc}</p>
      <div className="mt-4 text-sm font-bold text-primary inline-flex items-center gap-1 group-hover:gap-2 transition-all">{cta} <ArrowRight size={16} /></div>
    </Link>
  );
}
