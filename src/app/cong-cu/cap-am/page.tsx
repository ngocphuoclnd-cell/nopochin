import type { Metadata } from "next";
import { MinimalPairs } from "@/components/tools/MinimalPairs";

export const metadata: Metadata = { title: "Luyện cặp âm dễ nhầm" };

export default function PairsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Luyện tai phân biệt âm</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Luyện cặp âm dễ nhầm</h1>
        <p className="text-muted mt-2">Người Việt hay nhầm z/zh, s/sh, in/ing, n/l… Nghe một âm, chọn đúng âm vừa nghe. Tai phân biệt được thì miệng mới nói chuẩn được.</p>
      </div>
      <MinimalPairs />
    </div>
  );
}
