import { Suspense } from "react";
import type { Metadata } from "next";
import { Shadowing } from "@/components/tools/Shadowing";

export const metadata: Metadata = { title: "Shadowing – nói nhại" };

export default function ShadowingPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Kỹ thuật của phiên dịch viên</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Shadowing – nói nhại</h1>
        <p className="text-muted mt-2">Nghe câu mẫu → nhại lại ngay, bắt chước cả ngữ điệu và tốc độ → ghi âm và so sánh. Mỗi ngày 10 phút shadowing giúp phát âm tự nhiên và phản xạ nói nhanh như người bản xứ.</p>
      </div>
      <Suspense fallback={<div className="h-96 card animate-pulse" />}>
        <Shadowing />
      </Suspense>
    </div>
  );
}
