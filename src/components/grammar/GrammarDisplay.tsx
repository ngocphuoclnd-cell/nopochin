"use client";
import { SpeakButton } from "@/components/common/SpeakButton";
import { useDisplayZh } from "@/components/common/Tone";
import { useMounted } from "@/lib/useMounted";
import { useProgress } from "@/store/progress";

interface GrammarEx { zh: string; py: string; vi: string }
interface GrammarMistake { wrong: string; wrongPy?: string; right: string; rightPy?: string; note: string }

export function GrammarText({ text }: { text: string }) {
  const mounted = useMounted();
  const dzh = useDisplayZh();
  return <>{mounted ? dzh(text) : text}</>;
}

export function GrammarExamples({ examples }: { examples: GrammarEx[] }) {
  const mounted = useMounted();
  const showPinyin = useProgress((s) => s.settings.showPinyin);
  const dzh = useDisplayZh();
  const showPy = mounted && showPinyin;
  const showZh = (s: string) => (mounted ? dzh(s) : s);
  return (
    <div className="mt-3 divide-y divide-border">
      {examples.map((e, i) => (
        <div key={i} className="py-3 flex gap-3 items-start">
          <SpeakButton text={e.zh} />
          <div>
            <div className="han-sans text-xl">{showZh(e.zh)}</div>
            {showPy && <div className="text-xs text-muted">{e.py}</div>}
            <div className="text-sm mt-0.5">{e.vi}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function GrammarMistakes({ mistakes }: { mistakes: GrammarMistake[] }) {
  const mounted = useMounted();
  const showPinyin = useProgress((s) => s.settings.showPinyin);
  const dzh = useDisplayZh();
  const showPy = mounted && showPinyin;
  const showZh = (s: string) => (mounted ? dzh(s) : s);
  return (
    <div className="mt-3 space-y-3">
      {mistakes.map((m, i) => (
        <div key={i} className="grid sm:grid-cols-2 gap-2">
          <div className="rounded-xl bg-danger-soft p-3">
            <div className="text-xs font-bold text-danger">✗ Sai</div>
            <div className="han-sans text-lg line-through decoration-danger/50">{showZh(m.wrong)}</div>
            {showPy && m.wrongPy && <div className="text-xs text-muted mt-0.5">{m.wrongPy}</div>}
          </div>
          <div className="rounded-xl bg-jade-soft p-3 flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-jade">✓ Đúng</div>
              <div className="han-sans text-lg">{showZh(m.right)}</div>
              {showPy && m.rightPy && <div className="text-xs text-muted mt-0.5">{m.rightPy}</div>}
            </div>
            <SpeakButton text={m.right} />
          </div>
          <div className="sm:col-span-2 text-sm text-muted">→ {showZh(m.note)}</div>
        </div>
      ))}
    </div>
  );
}
