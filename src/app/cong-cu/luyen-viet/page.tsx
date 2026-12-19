import { Suspense } from "react";
import type { Metadata } from "next";
import { WritingTool } from "@/components/tools/WritingTool";

export const metadata: Metadata = { title: "Luyện viết chữ Hán" };

export default function WritingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Thứ tự nét chuẩn</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Luyện viết chữ Hán</h1>
        <p className="text-muted mt-2 max-w-3xl">Viết đúng thứ tự nét giúp nhớ chữ lâu và viết đẹp. Quy tắc cơ bản: <b>ngang trước sổ sau, phẩy trước mác sau, trên trước dưới sau, trái trước phải sau, ngoài trước trong sau, vào nhà rồi đóng cửa, giữa trước hai bên sau</b>.</p>
      </div>
      <Suspense fallback={<div className="h-96 card animate-pulse" />}>
        <WritingTool />
      </Suspense>
    </div>
  );
}
