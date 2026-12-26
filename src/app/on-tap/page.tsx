import { Suspense } from "react";
import type { Metadata } from "next";
import { ReviewHub } from "@/components/review/ReviewHub";

export const metadata: Metadata = {
  title: "Ôn tập thông minh FSRS",
  description: "Ôn tập từ vựng tiếng Trung lặp lại ngắt quãng bằng thuật toán FSRS, tự tạo bộ thẻ flashcard từ Excel/Word/CSV và ôn riêng từ hay quên.",
};

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 pt-8 space-y-8 animate-pulse" aria-hidden>
          <div className="space-y-2">
            <div className="h-4 w-44 rounded bg-bg-soft" />
            <div className="h-12 w-48 rounded-xl bg-bg-soft" />
            <div className="h-10 w-2/3 rounded-xl bg-bg-soft" />
          </div>
          <div className="h-48 rounded-[28px] bg-bg-soft" />
          <div className="h-20 rounded-2xl bg-bg-soft/60" />
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[0, 1, 2, 3, 4].map((k) => (
              <div key={k} className="h-28 rounded-2xl bg-bg-soft/60" />
            ))}
          </div>
          <div className="h-40 rounded-2xl bg-bg-soft/50" />
        </div>
      }
    >
      <ReviewHub />
    </Suspense>
  );
}
