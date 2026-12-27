"use client";
// Phát âm Pinyin giọng chuẩn Bắc Kinh cố định (kho mở Public Domain mp3-chinese-pinyin-sound qua CDN jsDelivr)
// kèm lưu đệm Offline trong Cache Storage và tự động chuyển mượt sang Web Speech API khi cần.
import { registerExternalAudioStop, speak, stopSpeaking } from "@/lib/tts";

const CDN_BASE = "https://cdn.jsdelivr.net/gh/davinfifield/mp3-chinese-pinyin-sound@master/mp3";
export const PINYIN_AUDIO_CACHE = "nopochin-audio-v1";

// 26 âm tiết hiếm không có file MP3 trong bộ gốc -> chuyển thẳng sang Web Speech API (tránh phát sinh HTTP 404)
const NO_MP3 = new Set([
  "biao1", "cuo2", "diao1", "lin1", "lun1", "mou3",
  "o1", "o2", "o3", "o4", "xiang2", "xin3", "xiu1",
  "zhai4", "zhan1", "kei1", "bia1", "m2", "m4", "yo1",
  "sang3", "dia3", "tei1", "fiao4", "eng1", "biang2",
]);

let activeAudio: HTMLAudioElement | null = null;

export function stopPinyinAudio(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
}

registerExternalAudioStop(stopPinyinAudio);

/** Chuẩn hóa khóa âm tiết ("lv" -> "luu", "nv" -> "nuu", "ü" -> "uu") sang tên file MP3 */
export function normalizePinyinAudioKey(syllableKey: string, tone: string | number): string | null {
  const t = String(tone).trim();
  if (!/^[1-4]$/.test(t)) return null;
  const clean = syllableKey
    .trim()
    .toLowerCase()
    .replace(/u:/g, "v")
    .replace(/ü/g, "v");
  if (!/^[a-z]+$/.test(clean)) return null;
  if (NO_MP3.has(`${clean}${t}`)) return null;
  const mapped = clean.replace(/v/g, "uu");
  return `${mapped}${t}`;
}

/** Trả về URL MP3 cố định của âm tiết + thanh điệu, hoặc null nếu cần dùng TTS dự phòng */
export function pinyinAudioUrl(syllableKey: string, tone: string | number): string | null {
  const fileKey = normalizePinyinAudioKey(syllableKey, tone);
  return fileKey ? `${CDN_BASE}/${fileKey}.mp3` : null;
}

/** Phát âm tiết Pinyin bằng giọng chuẩn Bắc Kinh cố định; nếu lỗi/ngoại tuyến tự chuyển sang Web Speech API */
export async function playPinyinSyllable(
  syllableKey: string,
  tone: string | number,
  fallbackHanzi?: string,
  rate = 0.9,
  onStart?: () => void,
): Promise<"mp3" | "tts"> {
  if (typeof window === "undefined") return "tts";
  const url = pinyinAudioUrl(syllableKey, tone);
  if (!url) {
    if (fallbackHanzi) await speak(fallbackHanzi, { rate, onStart });
    return "tts";
  }

  try {
    stopSpeaking();
    stopPinyinAudio();
    const audio = new Audio(url);
    audio.playbackRate = Math.min(1.25, Math.max(0.65, rate));
    activeAudio = audio;
    await audio.play();
    onStart?.();
    return "mp3";
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return "tts";
    if (fallbackHanzi) await speak(fallbackHanzi, { rate, onStart });
    return "tts";
  }
}

// A single Han character has no context for the browser's speech engine.
// Use the card's reading, with an unambiguous homophone if the recording is unavailable.
const fallbackSound: Record<string, string> = {
  zhi1: "知", jiao1: "交", wei4: "位", xing2: "形", jia3: "甲", bian4: "变", chao2: "潮",
  zhe2: "哲", gu4: "顾", gan4: "幹", dao4: "到", liang2: "良", diao4: "掉", jin4: "进",
  juan3: "卷", qu3: "取", zhan1: "沾", jia1: "家", ying1: "英", gong1: "工", lei1: "勒",
  fo2: "佛", huang3: "恍", ke2: "咳", bao1: "包",
};

export function speakWord(word: { hz: string; pn: string }, rate?: number) {
  const match = /^([a-z]+)([1-4])$/.exec(word.pn);
  if (match && /^[只教为行假便朝折故干倒量调尽卷曲粘夹应供勒佛晃壳剥]$/.test(word.hz)) {
    return playPinyinSyllable(match[1], match[2], fallbackSound[word.pn] ?? word.hz, rate);
  }
  return speak(word.hz, { rate });
}

export const CORE_SYLLABLES = Array.from(
  new Set([
    "a", "o", "e", "yi", "wu", "yu",
    "ba", "pa", "ma", "fa", "da", "ta", "na", "la",
    "ga", "ka", "ha", "ji", "qi", "xi", "ju", "qu", "xu",
    "zhi", "chi", "shi", "ri", "zi", "ci", "si",
    "za", "ca", "sa", "zha", "cha", "sha",
    "an", "ang", "en", "eng", "yin", "ying",
    "ni", "hao", "xie", "bu", "wo",
  ]),
);

/** Tải trước danh sách âm tiết cốt lõi cho Chặng 0 & Bảng Pinyin vào Cache Storage để học Offline */
export async function prefetchCorePinyinAudio(
  onProgress?: (done: number, total: number) => void,
): Promise<{ cached: number; total: number }> {
  let validKeys: Set<string> | null = null;
  try {
    const res = await fetch("/data/syllables.json");
    if (res.ok) {
      const syls = (await res.json()) as Record<string, Record<string, unknown>>;
      validKeys = new Set<string>();
      for (const [k, tones] of Object.entries(syls)) {
        for (const t of Object.keys(tones)) {
          if (/^[1-4]$/.test(t)) validKeys.add(`${k}${t}`);
        }
      }
    }
  } catch {
    // nếu chưa tải được syllables.json vẫn kiểm tra qua NO_MP3
  }
  const urls: string[] = [];
  for (const s of CORE_SYLLABLES) {
    for (const t of [1, 2, 3, 4]) {
      if (validKeys && !validKeys.has(`${s}${t}`)) continue;
      const u = pinyinAudioUrl(s, t);
      if (u) urls.push(u);
    }
  }
  if (typeof caches === "undefined") return { cached: 0, total: urls.length };
  const cache = await caches.open(PINYIN_AUDIO_CACHE);
  let cached = 0;
  const BATCH = 12;
  for (let i = 0; i < urls.length; i += BATCH) {
    const slice = urls.slice(i, i + BATCH);
    await Promise.allSettled(
      slice.map(async (u) => {
        const hit = await cache.match(u);
        if (hit) {
          cached++;
          return;
        }
        const res = await fetch(u, { mode: "cors" });
        if (res.ok) {
          await cache.put(u, res.clone());
          cached++;
        }
      }),
    );
    onProgress?.(Math.min(urls.length, i + slice.length), urls.length);
  }
  return { cached, total: urls.length };
}
