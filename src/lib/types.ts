export interface Example {
  at?: number; // vị trí UTF-16 của từ đã được duyệt cho bài điền từ
  zh: string;
  py: string;
  vi?: string;
  en?: string;
  tk?: string[];         // câu đã tách từ (bỏ dấu câu) cho dạng bài sắp xếp câu
}

export interface Word {
  id: string;            // "h1-0001"
  hz: string;            // giản thể
  tr?: string;           // phồn thể (nếu khác)
  py: string;            // pinyin có dấu "xué xí"
  pn: string;            // pinyin số "xue2 xi2"
  hv?: string;           // âm Hán Việt "học tập"
  vi: string[];          // nghĩa tiếng Việt
  en: string[];          // nghĩa tiếng Anh (dự phòng)
  pos?: string[];        // từ loại (mã)
  cl?: string[];         // lượng từ
  lv: number;            // cấp HSK 3.0 (1..7, 7 = 7–9)
  old?: number;          // cấp HSK 2.0 (1..6)
  fq?: number;           // thứ hạng tần suất
  ex?: Example[];
}

export interface Lesson {
  id: string;            // "h1-l01"
  level: number;
  index: number;         // 1-based
  title: string;
  words: Word[];
}

export interface LevelData {
  level: number;
  name: string;
  wordCount: number;
  lessons: Lesson[];
}

export interface LevelMeta {
  level: number;
  name: string;
  short: string;
  wordCount: number;
  lessonCount: number;
  desc: string;
}

export interface CharInfo {
  hv?: string;           // Hán Việt
  nv?: string;           // nghĩa chữ (Thiều Chửu)
  rad?: string;          // bộ thủ
  dec?: string;          // cấu tạo (IDS)
  ety?: string;          // giải nghĩa cấu tạo (tiếng Anh, Make Me a Hanzi)
  def?: string;
}

/** Mục từ điển gọn: [giản thể, phồn thể, pinyin số, nghĩa Việt "/" ngăn cách, cấp HSK?] */
export type DictEntry = [string, string, string, string, number?];

export interface Sentence { zh: string; py: string; vi?: string; en?: string }
