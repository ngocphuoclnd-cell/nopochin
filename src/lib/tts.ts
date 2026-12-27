"use client";
// Phát âm tiếng Trung bằng Web Speech API (miễn phí, chạy trong trình duyệt).
// Hỗ trợ chia đoạn tự động theo câu cho văn bản dài (HSK 6–9 & Phòng Đọc Mở) để tránh lỗi Chrome tự ngắt sau ~15s.

let cachedVoice: SpeechSynthesisVoice | null | undefined;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speakSessionId = 0;
const externalStops = new Set<() => void>();

export function registerExternalAudioStop(fn: () => void): void {
  externalStops.add(fn);
}

/** Tách văn bản tiếng Trung dài thành từng đoạn ngắn <= maxChunk ký tự theo dấu ngắt câu tự nhiên */
export function splitSentencesForTts(text: string, maxChunk = 110): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunk) return [cleaned];

  const rawPieces = cleaned
    .split(/(?<=[。！？；!?;\n])/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushPiece = (piece: string) => {
    if (piece.length <= maxChunk) {
      if (!current) {
        current = piece;
      } else if (current.length + piece.length <= maxChunk) {
        current += piece;
      } else {
        chunks.push(current);
        current = piece;
      }
      return;
    }

    // Nếu 1 câu đơn lẻ dài hơn maxChunk, tách tiếp theo dấu phẩy
    if (current) {
      chunks.push(current);
      current = "";
    }
    const subParts = piece.split(/(?<=[，,、：:])/).map((s) => s.trim()).filter(Boolean);
    for (const sub of subParts) {
      if (sub.length > maxChunk) {
        for (let i = 0; i < sub.length; i += maxChunk) {
          chunks.push(sub.slice(i, i + maxChunk));
        }
      } else if (!current) {
        current = sub;
      } else if (current.length + sub.length <= maxChunk) {
        current += sub;
      } else {
        chunks.push(current);
        current = sub;
      }
    }
  };

  for (const piece of rawPieces) pushPiece(piece);
  if (current) chunks.push(current);
  return chunks;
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

export interface SpeakOptions { rate?: number; onEnd?: () => void; onStart?: () => void }

export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  externalStops.forEach((fn) => fn());
  const session = ++speakSessionId;
  const voice = await getChineseVoice();
  if (session !== speakSessionId) return;

  const synth = window.speechSynthesis;
  synth.cancel();

  const chunks = splitSentencesForTts(text, 110);
  if (!chunks.length) {
    opts.onEnd?.();
    return;
  }

  const baseRate = readStoredRate();
  const effectiveRate =
    opts.rate !== undefined ? Math.min(1.4, Math.max(0.5, opts.rate * (baseRate / 0.9))) : baseRate;

  for (const chunk of chunks) {
    if (session !== speakSessionId) return;
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(chunk);
      activeUtterance = u;
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? "zh-CN";
      u.rate = effectiveRate;
      if (opts.onStart) u.onstart = opts.onStart;
      u.onend = () => {
        if (activeUtterance === u) activeUtterance = null;
        resolve();
      };
      u.onerror = () => {
        if (activeUtterance === u) activeUtterance = null;
        resolve();
      };
      synth.speak(u);
    });
  }

  if (session === speakSessionId) {
    opts.onEnd?.();
  }
}

export function stopSpeaking() {
  speakSessionId++;
  externalStops.forEach((fn) => fn());
  activeUtterance = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
