"use client";
// Phát âm tiếng Trung bằng Web Speech API (miễn phí, chạy trong trình duyệt).

let cachedVoice: SpeechSynthesisVoice | null | undefined;
let activeUtterance: SpeechSynthesisUtterance | null = null;
const externalStops = new Set<() => void>();

export function registerExternalAudioStop(fn: () => void): void {
  externalStops.add(fn);
}

function readStoredRate(): number {
  try {
    const raw = localStorage.getItem("nopochin-progress");
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { settings?: { rate?: unknown } } };
      const r = Number(parsed?.state?.settings?.rate);
      if (Number.isFinite(r) && r >= 0.5 && r <= 1.5) return r;
    }
    const legacy = Number(localStorage.getItem("nopochin-rate"));
    if (Number.isFinite(legacy) && legacy >= 0.5 && legacy <= 1.5) return legacy;
  } catch {
    // ignore storage parse error
  }
  return 0.9;
}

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
  externalStops.forEach((fn) => fn());
  const voice = await getChineseVoice();
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  activeUtterance = u;
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? "zh-CN";
  const baseRate = readStoredRate();
  u.rate = opts.rate !== undefined ? Math.min(1.4, Math.max(0.5, opts.rate * (baseRate / 0.9))) : baseRate;
  return new Promise((resolve) => {
    u.onend = () => {
      if (activeUtterance === u) activeUtterance = null;
      opts.onEnd?.();
      resolve();
    };
    u.onerror = () => {
      if (activeUtterance === u) activeUtterance = null;
      resolve();
    };
    synth.speak(u);
  });
}

export function stopSpeaking() {
  externalStops.forEach((fn) => fn());
  activeUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
