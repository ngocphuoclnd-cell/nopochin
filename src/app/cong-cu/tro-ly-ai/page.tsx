import { Suspense } from "react";
import type { Metadata } from "next";
import { AiTutorHub } from "@/components/ai/AiTutorHub";

export const metadata: Metadata = {
  title: "Trợ lý AI HSK 1–9 · Đặt câu, Nhập vai, Biên dịch & Viết luận",
  description: "Bốn xưởng đầu ra AI: chấm đặt câu bắt bẫy Việt – Trung, đối thoại nhập vai 16 lượt HSK 1–9, biên phiên dịch Việt ↔ Trung và viết luận HSK 4–9 / tóm tắt HSK 6 缩写.",
};

export default function AiTutorPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 pt-8 pb-12 space-y-6 animate-pulse" aria-hidden>
          <div className="space-y-3">
            <div className="h-4 w-56 rounded bg-bg-soft" />
            <div className="h-12 w-3/4 rounded-xl bg-bg-soft" />
            <div className="h-10 w-2/3 rounded-xl bg-bg-soft" />
          </div>
          <div className="h-12 w-full rounded-2xl bg-bg-soft" />
          <div className="card h-[480px] bg-bg-soft/40" />
        </div>
      }
    >
      <AiTutorHub />
    </Suspense>
  );
}
