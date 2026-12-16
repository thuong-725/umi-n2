import { isKana, type Lang, type Word } from "./types";
import { shuffle } from "./util";

export type QType = "mean" | "read" | "kanji" | "ctx" | "listenWord" | "listenMean";
export const ALL_TYPES: QType[] = ["mean", "read", "kanji", "ctx", "listenWord", "listenMean"];

export type Confusables = [string, string][];

export const isConfusable = (c: Confusables, a: Word, b: Word) =>
  c.some(([x, y]) => (x === a.word && y === b.word) || (x === b.word && y === a.word));

/** Giá trị hiển thị trên đáp án, dùng để loại đáp án trùng nhau. */
export function optionKey(w: Word, type: QType, lang: Lang): string {
  switch (type) {
    case "mean":
    case "listenMean":
      return w.meaning[lang];
    case "read":
      return w.reading;
    default:
      return w.word;
  }
}

/** Dạng bài này có cần từ có kanji không. */
export const needsKanji = (t: QType) => t === "read" || t === "kanji";

/**
 * Chọn n đáp án nhiễu cho `w`.
 * - Không trùng nội dung đáp án với đáp án đúng hay với nhau.
 * - Dạng đọc / chọn Kanji: bỏ từ chỉ có kana.
 * - Dạng chọn Kanji / nghe chọn từ: bỏ từ đồng âm (cùng cách đọc), vì không phân biệt được.
 * - Dạng tình huống: bỏ các cặp dễ nhầm, để câu chỉ có một đáp án hợp lý.
 * - Ưu tiên từ cùng `group`.
 */
export function pickDistractors(
  w: Word,
  type: QType,
  pool: readonly Word[],
  opts: { lang: Lang; confusables: Confusables; n?: number; rnd?: () => number },
): Word[] {
  const { lang, confusables, n = 3, rnd = Math.random } = opts;
  const key = (x: Word) => optionKey(x, type, lang);
  const ok = (x: Word) =>
    x.id !== w.id &&
    key(x) !== key(w) &&
    x.meaning[lang] !== w.meaning[lang] &&
    !(needsKanji(type) && isKana(x)) &&
    !((type === "kanji" || type === "listenWord") && x.reading === w.reading) &&
    !(type === "ctx" && isConfusable(confusables, w, x));
  const same = shuffle(pool.filter((x) => x.group === w.group && ok(x)), rnd);
  const other = shuffle(pool.filter((x) => x.group !== w.group && ok(x)), rnd);
  const out: Word[] = [];
  const seen = new Set([key(w)]);
  for (const x of [...same, ...other]) {
    if (out.length === n) break;
    if (seen.has(key(x))) continue;
    seen.add(key(x));
    out.push(x);
  }
  return out;
}

/** Đưa câu trả lời sai quay lại hàng đợi sau `gap` câu (hoặc cuối hàng nếu gần hết). */
export function requeue<T>(queue: readonly T[], current: number, item: T, gap = 3): T[] {
  const q = queue.slice();
  q.splice(Math.min(current + 1 + gap, q.length), 0, item);
  return q;
}

/** Chọn dạng câu hỏi cho một từ theo chế độ đã chọn. */
export function pickType(w: Word, mode: QType | "mix", canListen: boolean, rnd = Math.random): QType {
  if (mode !== "mix") return mode;
  const types = ALL_TYPES.filter((t) => (canListen || !t.startsWith("listen")) && !(needsKanji(t) && isKana(w)));
  return types[Math.floor(rnd() * types.length)];
}
