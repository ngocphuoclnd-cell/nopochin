"use client";
import { useEffect, useMemo, useState } from "react";
import { Volume2, Flame, RefreshCw } from "lucide-react";
import { loadSyllables } from "@/lib/data";
import { speak } from "@/lib/tts";
import { numToMark } from "@/lib/pinyin";
import { buildPairs, PAIR_GROUPS, showSyl, type PairItem } from "@/lib/minimalPairs";
import { useProgress } from "@/store/progress";

export function MinimalPairs() {
  const [syl, setSyl] = useState<Record<string, Record<string, string>> | null>(null);
  const [groupId, setGroupId] = useState(PAIR_GROUPS[0].id);
  const [item, setItem] = useState<PairItem | null>(null);
  const [target, setTarget] = useState<"a" | "b">("a");
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0 });
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const logAnswer = useProgress((s) => s.logAnswer);
  const group = PAIR_GROUPS.find((g) => g.id === groupId)!;
  const pairs = useMemo(() => (syl ? buildPairs(syl, group) : []), [syl, group]);

  const nextFrom = (list: PairItem[]) => {
    if (!list.length) { setItem(null); return; }
    const it = list[Math.floor(Math.random() * list.length)];
    const t = Math.random() < 0.5 ? "a" : "b";
    setItem(it); setTarget(t); setPicked(null);
    setTimeout(() => speak(t === "a" ? it.charA : it.charB, { rate: 0.75 }), 200);
  };

  useEffect(() => {
    loadSyllables().then((s) => { setSyl(s); nextFrom(buildPairs(s, PAIR_GROUPS[0])); });
  }, []);

  const changeGroup = (id: string) => {
    setGroupId(id);
    if (syl) nextFrom(buildPairs(syl, PAIR_GROUPS.find((g) => g.id === id)!));
  };

  const answer = (c: "a" | "b") => {
    if (!item || picked) return;
    setPicked(c);
    const ok = c === target;
    setStats((s) => ({ right: s.right + (ok ? 1 : 0), total: s.total + 1, streak: ok ? s.streak + 1 : 0 }));
    if (ok) addXp(1);
    logActivity("pron");
    logAnswer(ok);
  };

  const play = (c: "a" | "b") => item && speak(c === "a" ? item.charA : item.charB, { rate: 0.75 });

  return (
    <div className="space-y-4">
      <div className="card p-3 flex flex-wrap gap-1.5">
        {PAIR_GROUPS.map((g) => (
          <button key={g.id} onClick={() => changeGroup(g.id)} className={`pill !px-3 !py-1.5 ${groupId === g.id ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>{g.label}</button>
        ))}
      </div>
      <div className="card p-6 md:p-10 text-center">
        <div className="flex justify-between text-sm mb-4">
          <span className="text-muted">{pairs.length} cặp âm</span>
          <span className="flex items-center gap-2"><b className="tabular-nums">{stats.right}/{stats.total}</b><span className="pill bg-primary-soft text-primary"><Flame size={13} />{stats.streak}</span></span>
        </div>
        {item ? (
          <>
            <button onClick={() => play(target)} className="w-24 h-24 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg hover:scale-105 transition mx-auto" aria-label="Nghe"><Volume2 size={40} /></button>
            <div className="text-sm text-muted mt-3">Bạn nghe thấy âm nào?</div>
            <div className="grid grid-cols-2 gap-3 max-w-md mx-auto mt-5">
              {(["a", "b"] as const).map((c) => {
                const s = c === "a" ? item.a : item.b;
                const ch = c === "a" ? item.charA : item.charB;
                const cls = !picked ? "border-border hover:border-primary" : c === target ? "border-jade bg-jade-soft" : c === picked ? "border-danger bg-danger-soft" : "border-border opacity-60";
                return (
                  <button key={c} onClick={() => answer(c)} className={`rounded-2xl border-2 p-4 transition ${cls}`}>
                    <div className={`text-3xl font-extrabold t${item.tone}`}>{numToMark(s + item.tone)}</div>
                    {picked && <div className="han-sans text-xl mt-1">{ch}</div>}
                  </button>
                );
              })}
            </div>
            {picked && (
              <div className="mt-5 animate-pop space-y-3">
                <div className={`font-extrabold ${picked === target ? "text-jade" : "text-danger"}`}>{picked === target ? "Chính xác!" : `Đó là “${showSyl(target === "a" ? item.a : item.b)}”`}</div>
                <div className="flex justify-center gap-2">
                  <button onClick={() => play("a")} className="btn btn-ghost !py-1.5 text-sm"><Volume2 size={14} /> {showSyl(item.a)}</button>
                  <button onClick={() => play("b")} className="btn btn-ghost !py-1.5 text-sm"><Volume2 size={14} /> {showSyl(item.b)}</button>
                  <button onClick={() => nextFrom(pairs)} className="btn btn-primary !py-1.5 text-sm"><RefreshCw size={14} /> Tiếp</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-muted py-10">{syl ? "Không có cặp âm cho nhóm này." : "Đang tải…"}</div>
        )}
      </div>
      <div className="card p-4 text-sm"><b>Mẹo {group.label}:</b> <span className="text-muted">{group.tip}</span></div>
    </div>
  );
}
