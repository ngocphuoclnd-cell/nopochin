import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Giới thiệu & phương pháp" };

const STEPS: [string, React.ReactNode][] = [
  ["Chặng 0 — 7 Ngày Nhập Môn (cho người mới từ số 0)", "Mỗi ngày 10 phút cầm tay chỉ việc: 4 thanh điệu + đo sóng âm giọng thật, âm bật hơi, sơ đồ vị trí lưỡi z/zh/j, 7 quy tắc bút thuận và 8 câu mở lời đầu tiên."],
  ["Mỗi ngày: 1 bài mới + ôn tập FSRS", "Học 1 bài (khoảng 10 từ) theo thứ tự Học thẻ → Bài tập (có thanh bộ gõ Pinyin chọn chữ đồng âm), rồi ôn hết thẻ đến hạn. 10 từ/ngày ≈ 3.600 từ/năm."],
  ["Mỗi tuần: ngữ pháp, đồng nghĩa & Phòng Đọc Mở", <>Học 2–3 điểm ngữ pháp (110 chuyên đề HSK 1–9), phân biệt cặp từ gần nghĩa và văn viết <Link href="/cong-cu/tu-dong-nghia/" className="text-primary font-semibold hover:underline">书面语</Link>, hoặc dán bài báo/tiểu thuyết thật vào <Link href="/doc/tu-nhap/" className="text-primary font-semibold hover:underline">Phòng Đọc Mở</Link> để tra 1 chạm và lưu FSRS.</>],
  ["Đầu ra chủ động mỗi ngày", <>Shadowing 420 câu HSK 1–9, đo sóng âm thanh điệu & biến điệu 2–3 âm tiết tại <Link href="/cong-cu/luyen-thanh-dieu/" className="text-primary font-semibold hover:underline">Luyện thanh điệu</Link>, cùng 4 xưởng AI (đặt câu, đàm thoại 16 lượt rảnh tay, biên–phiên dịch Việt ↔ Trung và viết luận HSK 4–9 / HSK 6 缩写).</>],
  ["Kiểm tra cấp độ & Thi thử HSK 1–9", "Cuối mỗi chặng làm kiểm tra định kỳ; hết cấp làm bài Thi thử HSK 1–9 (lên tới 90 phút, 65 câu) có đồng hồ đếm ngược 3 kỹ năng Nghe – Đọc – Viết."],
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 space-y-8">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Về NopoChin</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Học tiếng Trung đúng cách cho người Việt</h1>
        <p className="text-muted mt-3">NopoChin là nền tảng học tiếng Trung miễn phí, thiết kế riêng cho người Việt: tận dụng âm Hán Việt, tập trung vào thanh điệu ngay từ đầu, và dùng khoa học về trí nhớ (lặp lại ngắt quãng, nhớ lại chủ động) để bạn học ít mà nhớ lâu.</p>
      </div>
      <section className="card p-6">
        <h2 className="text-2xl font-extrabold">Lộ trình gợi ý</h2>
        <ol className="mt-4 space-y-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex gap-4">
              <span className="w-9 h-9 rounded-full bg-primary text-on-primary font-bold grid place-items-center shrink-0">{i + 1}</span>
              <div><div className="font-bold">{t}</div><p className="text-sm text-muted">{d}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <section className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="font-extrabold">Vì sao Hán Việt giúp nhớ nhanh?</h3>
          <p className="text-sm text-muted mt-2">Phần lớn từ vựng học thuật tiếng Trung có âm Hán Việt quen thuộc: 经济 kinh tế, 注意 chú ý, 图书馆 đồ thư quán (thư viện). Khi thấy âm Hán Việt, não bạn liên kết ngay với nghĩa tiếng Việt, giảm một nửa công sức ghi nhớ.</p>
        </div>
        <div className="card p-5">
          <h3 className="font-extrabold">FSRS là gì?</h3>
          <p className="text-sm text-muted mt-2">FSRS (Free Spaced Repetition Scheduler) là thuật toán ôn tập hiện đại, dự đoán chính xác thời điểm bạn sắp quên từng thẻ. So với lịch ôn cố định, FSRS giúp giảm 20–30% số lần ôn mà vẫn giữ tỉ lệ nhớ ~90%.</p>
        </div>
      </section>
      <div className="card p-5 text-sm text-muted">
        Tiến độ học được lưu tức thì ngay trên trình duyệt (học được cả khi mất mạng qua PWA) và hỗ trợ <b>đăng nhập đồng bộ tự động đa thiết bị</b> giữa máy tính với điện thoại mà không lo mất dữ liệu. <Link href="/ban-quyen" className="text-primary font-semibold">Xem nguồn dữ liệu & bản quyền</Link>.
      </div>
    </div>
  );
}
