import type { Metadata } from "next";
import { ToneTrainer } from "@/components/tools/ToneTrainer";

export const metadata: Metadata = { title: "Luyện thanh điệu" };

export default function ToneTrainerPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Luyện tai nghe thanh điệu</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Luyện thanh điệu</h1>
        <p className="text-muted mt-2">Nghe từ thật trong HSK rồi chọn thanh. Người bản xứ nhận diện thanh điệu theo <b>cặp</b> — luyện 20 tổ hợp cặp thanh là cách nhanh nhất để nghe – nói chuẩn.</p>
      </div>
      <ToneTrainer />
    </div>
  );
}
