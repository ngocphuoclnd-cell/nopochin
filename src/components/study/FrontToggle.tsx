"use client";
import { useProgress } from "@/store/progress";

export function FrontToggle() {
  const front = useProgress((s) => s.settings.frontSide);
  const setSettings = useProgress((s) => s.setSettings);
  return (
    <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
      <span className="text-muted hidden sm:inline">Mặt trước:</span>
      <div className="flex p-0.5 rounded-full border border-border bg-surface">
        {([["zh", "Trung"], ["vi", "Việt"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setSettings({ frontSide: k })} className={`px-3 py-1 rounded-full ${front === k ? "bg-primary text-on-primary" : "text-muted"}`}>{l}</button>
        ))}
      </div>
    </div>
  );
}
