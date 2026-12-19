import { Suspense } from "react";
import type { Metadata } from "next";
import { WritingSheet } from "@/components/print/WritingSheet";

export const metadata: Metadata = { title: "In vở luyện viết", robots: { index: false } };

export default function PrintSheetPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-muted">Đang tạo vở…</div>}>
      <WritingSheet />
    </Suspense>
  );
}
