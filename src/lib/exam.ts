import { pickDistractors, pickType, type QType } from "./quiz";
import type { Confusables } from "./quiz";
import type { GrammarPoint, Lang, StarItem, Word } from "./types";
import { isKana } from "./types";
import { shuffle } from "./util";

export type ExamType = QType | "gfill" | "gstar";

export const TYPE_LABEL: Record<string, string> = {
  mean: "Chọn nghĩa",
  read: "Chọn cách đọc",
  kanji: "Chọn Kanji",
  ctx: "Tình huống",
  listenWord: "Nghe chọn từ",
  listenMean: "Nghe chọn nghĩa",
  gfill: "Điền mẫu ngữ pháp",
  gorder: "Sắp xếp câu ★",
  gstar: "Câu ★",
};
export const MODE_LABEL: Record<string, string> = {
  ...TYPE_LABEL,
  mix: "Trộn",
  grammar: "Ngữ pháp",
  exam: "Thi thử",
};

export type ExamOption = { id: string; label: string; sub?: string };
export type ExamQ = {
  key: string;
  type: ExamType;
  /** id từ hoặc mẫu ngữ pháp được hỏi */
  itemId: string;
  options: ExamOption[];
  answer: number;
  /** câu ví dụ (gfill) */
  ex?: number;
  /** câu ★ (gstar) */
  star?: StarItem;
};

const wordLabel = (o: Word, type: QType, lang: Lang): ExamOption => {
  if (type === "mean" || type === "listenMean") return { id: o.id, label: o.meaning[lang] };
  if (type === "read") return { id: o.id, label: o.reading };
  return { id: o.id, label: o.word, sub: (type === "ctx" || type === "listenWord") && !isKana(o) ? o.reading : undefined };
};

export function wordQuestion(w: Word, type: QType, pool: Word[], lang: Lang, confusables: Confusables, rnd = Math.random): ExamQ {
  const opts = shuffle([w, ...pickDistractors(w, type, pool, { lang, confusables, rnd })], rnd);
  return { key: `${w.id}-${type}`, type, itemId: w.id, options: opts.map((o) => wordLabel(o, type, lang)), answer: opts.indexOf(w) };
}

export function grammarFillQuestion(g: GrammarPoint, options: GrammarPoint[], rnd = Math.random): ExamQ {
  const ex = Math.floor(rnd() * g.examples.length);
  return {
    key: `${g.id}-gfill`,
    type: "gfill",
    itemId: g.id,
    ex,
    options: options.map((o) => ({ id: o.id, label: o.pattern.replace(/^〜/, "") })),
    answer: options.findIndex((o) => o.id === g.id),
  };
}

/** Câu ★ kiểu JLPT: 4 mảnh xáo trộn, hỏi mảnh nào nằm ở ô ★. */
export function grammarStarQuestion(g: GrammarPoint, rnd = Math.random): ExamQ | null {
  const it = g.order?.[Math.floor(rnd() * (g.order?.length ?? 0))];
  if (!it) return null;
  const idx = shuffle([0, 1, 2, 3], rnd);
  return {
    key: `${g.id}-gstar`,
    type: "gstar",
    itemId: g.id,
    star: it,
    options: idx.map((i) => ({ id: `${g.id}-${i}`, label: it.pieces[i] })),
    answer: idx.indexOf(it.star),
  };
}

/**
 * Đề thi thử: mặc định 30 câu, khoảng 2/3 từ vựng và 1/3 ngữ pháp (nếu có cả hai).
 * Mỗi từ / mẫu chỉ xuất hiện một lần.
 */
export function buildExam(opts: {
  words: Word[];
  grammar: GrammarPoint[];
  wordPool: Word[];
  grammarOptions: (g: GrammarPoint) => GrammarPoint[];
  lang: Lang;
  confusables: Confusables;
  canListen: boolean;
  n?: number;
  rnd?: () => number;
}): ExamQ[] {
  const { words, grammar, n = 30, rnd = Math.random } = opts;
  let nG = grammar.length ? (words.length ? Math.round(n / 3) : n) : 0;
  nG = Math.min(nG, grammar.length);
  const nW = Math.min(n - nG, words.length);
  const qs: ExamQ[] = [];
  for (const w of shuffle(words, rnd).slice(0, nW)) {
    qs.push(wordQuestion(w, pickType(w, "mix", opts.canListen, rnd), opts.wordPool, opts.lang, opts.confusables, rnd));
  }
  for (const g of shuffle(grammar, rnd).slice(0, nG)) {
    const star = rnd() < 0.4 ? grammarStarQuestion(g, rnd) : null;
    qs.push(star ?? grammarFillQuestion(g, opts.grammarOptions(g), rnd));
  }
  return shuffle(qs, rnd);
}

export type ExamResult = { correct: number; total: number; byType: Record<string, { c: number; t: number }>; wrong: number[] };

export function gradeExam(qs: ExamQ[], answers: (number | null)[]): ExamResult {
  const byType: ExamResult["byType"] = {};
  const wrong: number[] = [];
  let correct = 0;
  qs.forEach((q, i) => {
    const b = (byType[q.type] ??= { c: 0, t: 0 });
    b.t++;
    if (answers[i] === q.answer) {
      b.c++;
      correct++;
    } else wrong.push(i);
  });
  return { correct, total: qs.length, byType, wrong };
}
