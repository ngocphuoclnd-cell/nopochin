import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Giới thiệu & phương pháp" };

const STEPS = [
  ["Tuần 1: Phát âm", "Luyện bảng pinyin và 4 thanh điệu mỗi ngày 20 phút. Dùng công cụ Luyện thanh điệu đến khi đoán đúng ≥ 80% cặp thanh."],
  ["Mỗi ngày: 1 bài mới + ôn tập", "Học 1 bài (10 từ) theo thứ tự Học thẻ → Bài tập, rồi ôn hết thẻ đến hạn. 10 từ/ngày ≈ 3.600 từ/năm."],
  ["Mỗi tuần: ngữ pháp + bài đọc", "Học 2–3 điểm ngữ pháp và đọc 1–2 bài đọc đúng cấp. Lưu từ mới từ bài đọc vào ôn tập."],
  ["Nói mỗi ngày", "Shadowing 5–10 câu: nghe mẫu → nhại → ghi âm → so sánh. Nói to, bắt chước cả ngữ điệu."],
  ["Kiểm tra cấp độ", "Hết mỗi cấp, làm bài thi vượt cấp; đạt ≥ 85% thì sang cấp tiếp theo."],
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
