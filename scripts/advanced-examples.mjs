import { readFile } from "node:fs/promises";

// Each [target] gets its own cloze offset in the same unmarked sentence.
export async function loadSupplementalExamples() {
  const rows = [];
  for (const name of ["intermediate-examples", "advanced-examples"]) {
    const file = new URL(`../content/${name}.json`, import.meta.url);
    rows.push(...JSON.parse(await readFile(file, "utf8")));
  }
  const examples = new Map();
  const seen = new Set();
  for (const [marked, vi, py] of rows) {
    const targets = [...marked.matchAll(/\[([\p{Script=Han}]+)\]/gu)];
    const zh = marked.replace(/\[([\p{Script=Han}]+)\]/gu, "$1");
    if (!targets.length || /[\[\]]/.test(zh) || !/[。！？]”?$/.test(zh) ||
        !vi?.trim() || !/[.!?]”?$/.test(vi) || /\p{Script=Han}/u.test(vi) ||
        !py?.trim() || /\p{Script=Han}/u.test(py) || seen.has(zh)) {
      throw new Error(`Ví dụ HSK 5–9 sai định dạng hoặc trùng câu: ${marked}`);
    }
    seen.add(zh);
    for (const [i, match] of targets.entries()) {
      const hz = match[1];
      const at = match.index - 2 * i;
      if (examples.has(hz) || zh.indexOf(hz) !== at || zh.lastIndexOf(hz) !== at) {
        throw new Error(`Từ đích trùng hoặc sai vị trí: ${hz} trong ${marked}`);
      }
      examples.set(hz, { zh, py, vi, at });
    }
  }
  return examples;
}
