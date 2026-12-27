import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.resolve("public/data");
const byHeadword = new Map();
for (let level = 1; level <= 7; level++) {
  const { lessons } = JSON.parse(await readFile(path.join(OUT, "hsk", `${level}.json`), "utf8"));
  for (const lesson of lessons) {
    for (const word of lesson.words) byHeadword.set(word.hz, { word, lesson: lesson.index });
  }
}

// Source: H_DG_1110.pdf, vocabulary tables. 大都 (adverb) is read dàdōu.
// A manual gloss can also distinguish a syllabus reading from the course default.
// Syllabus serial number = row index + 1. Keep it independent of the course's stable card IDs.
const syllabus = JSON.parse(await readFile(path.resolve("content/syllabus.json"), "utf8"));
const counts = new Map();
for (const [, hz] of syllabus) counts.set(hz, (counts.get(hz) ?? 0) + 1);
const catalog = syllabus.map(([level, hz, py, sense]) => {
  const match = byHeadword.get(hz);
  if ((!match || counts.get(hz) > 1) && !sense) throw new Error(`Missing syllabus gloss: ${hz}`);
  return [level, hz, py, sense ?? match.word.vi[0], match?.word.id, match?.lesson, counts.get(hz) > 1, !!sense];
});
await writeFile(path.join(OUT, "syllabus.json"), JSON.stringify(catalog));
