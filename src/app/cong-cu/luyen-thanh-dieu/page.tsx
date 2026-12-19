import type { Metadata } from "next";
import { ToneTrainer } from "@/components/tools/ToneTrainer";
import { PitchRecorder } from "@/components/tools/PitchRecorder";

export const metadata: Metadata = { title: "Luyện thanh điệu & Đo cao độ giọng" };

export default function ToneTrainerPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 space-y-6">
      <div>
        <div className="text-xs font-bold tracking-[0.2em] text-primary uppercase">● Luyện tai nghe & đo sóng âm thanh điệu</div>
        <h1 className="text-4xl font-extrabold tracking-tight mt-2">Luyện thanh điệu</h1>
        <p className="text-muted mt-2">Đo trực tiếp đường cao độ giọng thật trên thang 5 bậc Chao, sau đó luyện nghe từ thật trong HSK theo <b>20 cặp thanh điệu</b> để nói chuẩn như người bản xứ.</p>
      </div>
      <PitchRecorder />
      <ToneTrainer />
    </div>
  );
}
