"use client";
// Ghi âm (MediaRecorder) và nhận dạng giọng nói tiếng Trung (Web Speech API, Chrome/Edge).

export function canRecord() {
  return typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";
}

export function canRecognize() {
  if (typeof window === "undefined") return false;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface Recording { url: string; transcript?: string }

/** Ghi âm tối đa `maxMs`, đồng thời nhận dạng giọng nói nếu trình duyệt hỗ trợ */
export async function recordOnce(maxMs = 8000, onStop?: () => void, recognize = true): Promise<{ stop: () => void; result: Promise<Recording> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  let transcript = "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let recog: any = null;
  if (recognize && SR) {
    recog = new SR();
    recog.lang = "zh-CN";
    recog.interimResults = false;
    recog.maxAlternatives = 1;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recog.onresult = (e: any) => { transcript = Array.from(e.results).map((r: any) => r[0].transcript).join(""); };
    recog.onerror = () => {};
    try { recog.start(); } catch { /* ignore */ }
  }
  let notified = false;
  let resolved = false;
  let resolveResult: (r: Recording) => void = () => {};
  const notifyStop = () => {
    if (notified) return;
    notified = true;
    onStop?.();
  };
  const finish = () => {
    if (resolved) return;
    resolved = true;
    stream.getTracks().forEach((t) => t.stop());
    const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
    notifyStop();
    // chờ kết quả nhận dạng một chút
    setTimeout(() => resolveResult({ url, transcript: transcript || undefined }), recog ? 700 : 0);
  };
  const result = new Promise<Recording>((resolve) => {
    resolveResult = resolve;
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    rec.onstop = () => finish();
    rec.onerror = () => finish();
  });
  rec.start();
  const timer = setTimeout(() => stop(), maxMs);
  function stop() {
    clearTimeout(timer);
    notifyStop();
    try { recog?.stop(); } catch { /* ignore */ }
    try {
      if (rec.state !== "inactive") {
        rec.stop();
        // phòng trường hợp trình duyệt không bắn onstop sau rec.stop()
        setTimeout(() => finish(), 1200);
      } else {
        finish();
      }
    } catch {
      finish();
    }
  }
  return { stop, result };
}

/** so khớp ký tự Hán giữa câu mẫu và câu nhận dạng (LCS) -> độ chính xác & ký tự khớp */
export function compareHanzi(target: string, said: string): { score: number; matched: boolean[] } {
  const a = [...target].filter((c) => /\p{Script=Han}/u.test(c));
  const b = [...said].filter((c) => /\p{Script=Han}/u.test(c));
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  const matched = new Array(a.length).fill(false);
  let i = a.length, j = b.length;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) { matched[i - 1] = true; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  return { score: a.length ? dp[a.length][b.length] / a.length : 0, matched };
}
