import { Suspense } from "react";
import type { Metadata } from "next";
import { ReviewHub } from "@/components/review/ReviewHub";

export const metadata: Metadata = {
  title: "Ôn tập thông minh FSRS",
  description: "Ôn tập từ vựng tiếng Trung lặp lại ngắt quãng bằng thuật toán FSRS, tự tạo bộ thẻ flashcard từ Excel/Word/CSV và ôn riêng từ hay quên.",
};

export default function ReviewPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 pt-8"><div className="h-72 rounded-3xl bg-bg-soft animate-pulse" /></div>}>
      <ReviewHub />
    </Suspense>
  );
}
