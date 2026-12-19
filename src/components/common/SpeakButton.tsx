"use client";
import { Volume2 } from "lucide-react";
import { speak } from "@/lib/tts";

export function SpeakButton({ text, size = 16 }: { text: string; size?: number }) {
  return (
    <button onClick={() => speak(text)} className="w-8 h-8 rounded-full grid place-items-center bg-primary-soft text-primary hover:bg-primary hover:text-on-primary transition shrink-0" aria-label="Nghe">
      <Volume2 size={size} />
    </button>
  );
}
