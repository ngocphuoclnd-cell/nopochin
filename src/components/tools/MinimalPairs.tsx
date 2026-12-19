"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Volume2, Flame, RefreshCw } from "lucide-react";
import { loadChars, loadSyllables } from "@/lib/data";
import { playPinyinSyllable } from "@/lib/pinyinAudio";
import { numToMark } from "@/lib/pinyin";
import { buildPairs, PAIR_GROUPS, showSyl, type PairItem } from "@/lib/minimalPairs";
import type { CharInfo } from "@/lib/types";
import { useProgress } from "@/store/progress";

function speakPairSide(it: PairItem, side: "a" | "b") {
  const key = side === "a" ? it.a : it.b;
  const ch = side === "a" ? it.charA : it.charB;
  playPinyinSyllable(key, Number(it.tone), ch, 0.8);
}

export function MinimalPairs() {
  const [syl, setSyl] = useState<Record<string, Record<string, string>> | null>(null);
  const [chars, setChars] = useState<Record<string, CharInfo> | null>(null);
  const [groupId, setGroupId] = useState(PAIR_GROUPS[0].id);
  const [item, setItem] = useState<PairItem | null>(null);
  const [target, setTarget] = useState<"a" | "b">("a");
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0 });
  const addXp = useProgress((s) => s.addXp);
  const logActivity = useProgress((s) => s.logActivity);
  const logAnswer = useProgress((s) => s.logAnswer);
  const group = PAIR_GROUPS.find((g) => g.id === groupId)!;

  // Ưu tiên cặp âm có cả 2 chữ đều nằm trong kho chữ HSK phổ thông (loại bỏ chữ cổ hiếm như 僔)
  const pairs = useMemo(() => {
    if (!syl) return [];
    const all = buildPairs(syl, group);
    if (!chars) return all;
    const hskOnly = all.filter((p) => chars[p.charA] && chars[p.charB]);
    return hskOnly.length >= 6 ? hskOnly : all;
  }, [syl, chars, group]);

  const nextFrom = useCallback((list: PairItem[]) => {
    if (!list.length) { setItem(null); return; }
    const it = list[Math.floor(Math.random() * list.length)];
    const t = Math.random() < 0.5 ? "a" : "b";
    setItem(it); setTarget(t); setPicked(null);
    setTimeout(() => speakPairSide(it, t), 180);
  }, []);

  useEffect(() => {
    Promise.all([loadSyllables(), loadChars().catch(() => null)]).then(([s, c]) => {
      setSyl(s);
      if (c) setChars(c);
      const raw = buildPairs(s, PAIR_GROUPS[0]);
      const filtered = c ? raw.filter((p) => c[p.charA] && c[p.charB]) : raw;
      nextFrom(filtered.length >= 6 ? filtered : raw);
    });
  }, [nextFrom]);

  const changeGroup = (id: string) => {
    setGroupId(id);
    if (syl) {
      const raw = buildPairs(syl, PAIR_GROUPS.find((g) => g.id === id)!);
      const filtered = chars ? raw.filter((p) => chars[p.charA] && chars[p.charB]) : raw;
      nextFrom(filtered.length >= 6 ? filtered : raw);
    }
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

  const play = (c: "a" | "b") => item && speakPairSide(item, c);

  return (
    <div className="space-y-4">
      <div className="card p-3 flex flex-wrap gap-1.5">
        {PAIR_GROUPS.map((g) => (
          <button key={g.id} onClick={() => changeGroup(g.id)} className={`pill !px-3 !py-1.5 ${groupId === g.id ? "bg-primary text-on-primary" : "bg-bg-soft"}`}>{g.label}</button>
        ))}
      </div>
      <div className="card p-6 md:p-10 text-center">
        <div className="flex justify-between text-sm mb-4">
          <span className="text-muted">{pairs.length} cặp âm thông dụng</span>
          <span className="flex items-center gap-2"><b className="tabular-nums">{stats.right}/{stats.total}</b><span className="pill bg-primary-soft text-primary"><Flame size={13} />{stats.streak}</span></span>
        </div>
        {item ? (
          <>
            <button onClick={() => play(target)} className="w-24 h-24 rounded-full bg-primary text-on-primary grid place-items-center shadow-lg hover:scale-105 transition mx-auto" aria-label="Nghe âm mẫu"><Volume2 size={40} /></button>
            <div className="text-sm text-muted mt-3">Bạn nghe thấy âm nào?</div>
            <div className="grid grid-cols-2 gap-3 max-w-md mx-auto mt-5">
              {(["a", "b"] as const).map((c) => {
                const s = c === "a" ? item.a : item.b;
                const ch = c === "a" ? item.charA : item.charB;
                const chInfo = chars?.[ch];
                const cls = !picked ? "border-border hover:border-primary" : c === target ? "border-jade bg-jade-soft" : c === picked ? "border-danger bg-danger-soft" : "border-border opacity-60";
                return (
                  <button key={c} onClick={() => answer(c)} className={`rounded-2xl border-2 p-4 transition ${cls}`}>
                    <div className={`text-3xl font-extrabold t${item.tone}`}>{numToMark(s + item.tone)}</div>
                    {picked && (
                      <div className="mt-1.5 space-y-0.5">
                        <div className="han-sans text-2xl font-bold">{ch}</div>
                        {chInfo && (
                          <div className="text-xs text-muted line-clamp-1">
                            {chInfo.hv && <b className="uppercase text-ink">{chInfo.hv}</b>}
                            {chInfo.nv && ` · ${chInfo.nv}`}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            {picked && (
              <div className="mt-5 animate-pop space-y-3">
                <div className={`font-extrabold ${picked === target ? "text-jade" : "text-danger"}`}>
                  {picked === target
                    ? `Chính xác! Đó là âm “${numToMark(showSyl(target === "a" ? item.a : item.b) + item.tone)}”`
                    : `Đáp án đúng là “${numToMark(showSyl(target === "a" ? item.a : item.b) + item.tone)}”`}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button onClick={() => play("a")} className="btn btn-ghost !py-1.5 text-sm"><Volume2 size={14} /> Nghe {numToMark(showSyl(item.a) + item.tone)}</button>
                  <button onClick={() => play("b")} className="btn btn-ghost !py-1.5 text-sm"><Volume2 size={14} /> Nghe {numToMark(showSyl(item.b) + item.tone)}</button>
                  <button onClick={() => nextFrom(pairs)} className="btn btn-primary !py-1.5 text-sm"><RefreshCw size={14} /> Tiếp theo</button>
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
