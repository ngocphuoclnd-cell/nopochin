"use client";
// Phát âm tiếng Trung bằng Web Speech API (miễn phí, chạy trong trình duyệt).

let cachedVoice: SpeechSynthesisVoice | null | undefined;

function scoreVoice(v: SpeechSynthesisVoice): number {
  const lang = v.lang.toLowerCase().replace("_", "-");
  if (!lang.startsWith("zh") && !lang.startsWith("cmn")) return -1;
  let s = 0;
  if (lang === "zh-cn" || lang.includes("hans")) s += 10;
  if (lang.includes("tw") || lang.includes("hk")) s -= 5;
  const n = v.name.toLowerCase();
  if (/xiaoxiao|yunxi|xiaoyi|natural|neural|online/.test(n)) s += 8;
  if (/google/.test(n)) s += 6;
  if (/huihui|kangkang|yaoyao/.test(n)) s += 2;
  return s;
}

export function getVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return Promise.resolve([]);
  const list = window.speechSynthesis.getVoices();
  if (list.length) return Promise.resolve(list);
  return new Promise((resolve) => {
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export async function getChineseVoice(): Promise<SpeechSynthesisVoice | null> {
  if (cachedVoice !== undefined) return cachedVoice;
  const voices = await getVoices();
  const ranked = voices.map((v) => [scoreVoice(v), v] as const).filter(([s]) => s >= 0).sort((a, b) => b[0] - a[0]);
  cachedVoice = ranked[0]?.[1] ?? null;
  return cachedVoice;
}

export async function hasChineseVoice(): Promise<boolean> {
  return (await getChineseVoice()) !== null;
}

export interface SpeakOptions { rate?: number; onEnd?: () => void }

export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voice = await getChineseVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? "zh-CN";
  const stored = Number(localStorage.getItem("nopochin-rate") || "0.9");
  u.rate = opts.rate ?? stored;
  return new Promise((resolve) => {
    u.onend = () => { opts.onEnd?.(); resolve(); };
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
