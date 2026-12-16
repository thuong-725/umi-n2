export type Lang = "vi" | "en" | "zh";
export type Tri = { vi: string; en: string; zh: string };

export type Word = {
  id: string;
  lesson: number;
  no: number;
  word: string;
  reading: string;
  hanViet: string | null;
  pos?: string;
  group: string;
  meaning: Tri;
  example: { ja: string; blank: string } & Tri;
};

export type Lesson = {
  id: number;
  title: string;
  range: [number, number];
  defaultDone: boolean;
  kind: "vocab" | "grammar";
};

/** Câu sắp xếp kiểu ★ (JLPT): 4 mảnh theo đúng thứ tự, star = vị trí ★ (0–3). */
export type StarItem = {
  before: string;
  pieces: [string, string, string, string];
  after: string;
  star: 0 | 1 | 2 | 3;
} & Tri;

export type GrammarExample = { ja: string; blank: string } & Tri;

export type GrammarPoint = {
  id: string;
  lesson: number;
  pattern: string;
  connection: string;
  meaning: Tri;
  nuance?: string;
  similar?: string[];
  examples: GrammarExample[];
  order?: StarItem[];
};

/** Từ chỉ viết bằng kana (không có kanji riêng). */
export const isKana = (w: Word) => w.word === w.reading;
