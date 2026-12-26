import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="hidden lg:block border-t border-border mt-10">
      <div className="mx-auto max-w-6xl px-4 py-10 grid md:grid-cols-4 gap-8 text-sm">
        <div className="md:col-span-2 space-y-3">
          <Logo />
          <p className="text-muted max-w-sm">
            Học tiếng Trung miễn phí theo chuẩn HSK 3.0 — flashcard có âm Hán Việt, ôn tập thông minh, luyện thanh điệu và chữ Hán.
          </p>
        </div>
        <div className="space-y-2">
          <div className="font-bold">Học</div>
          <Link href="/lo-trinh" className="block text-muted hover:text-primary">Lộ trình HSK 1–9</Link>
          <Link href="/lo-trinh/ngu-phap" className="block text-muted hover:text-primary">Ngữ pháp (110 chuyên đề)</Link>
          <Link href="/on-tap" className="block text-muted hover:text-primary">Ôn tập FSRS</Link>
          <Link href="/doc/tu-nhap" className="block text-muted hover:text-primary">Phòng Đọc Mở</Link>
          <Link href="/cong-cu/tro-ly-ai" className="block text-muted hover:text-primary">Trợ lý AI 4 Xưởng</Link>
        </div>
        <div className="space-y-2">
          <div className="font-bold">NopoChin</div>
          <Link href="/gioi-thieu" className="block text-muted hover:text-primary">Giới thiệu & phương pháp</Link>
          <Link href="/ban-quyen" className="block text-muted hover:text-primary">Nguồn dữ liệu & bản quyền</Link>
          <Link href="/hoc-lieu" className="block text-muted hover:text-primary">Học liệu</Link>
        </div>
      </div>
      <div className="text-center text-xs text-muted pb-16">© {new Date().getFullYear()} NopoChin · 学而时习之，不亦说乎</div>
    </footer>
  );
}
