import type { GrammarPoint, Lesson, Word } from "../lib/types";
import lessonsJson from "./lessons.json";
import confJson from "./confusables.json";

// Thêm bài mới chỉ cần thả file JSON vào thư mục, không phải sửa code.
const vocabFiles = import.meta.glob<{ default: Word[] }>("./vocab/*.json", { eager: true });
const grammarFiles = import.meta.glob<{ default: GrammarPoint[] }>("./grammar/*.json", { eager: true });

export const LESSONS = lessonsJson as Lesson[];
export const CONFUSABLES = confJson as [string, string][];
export const ALL_WORDS: Word[] = Object.values(vocabFiles)
  .flatMap((m) => m.default)
  .sort((a, b) => a.no - b.no);
export const ALL_GRAMMAR: GrammarPoint[] = Object.values(grammarFiles)
  .flatMap((m) => m.default)
  .sort((a, b) => a.id.localeCompare(b.id));

export const WORD_BY_ID = new Map(ALL_WORDS.map((w) => [w.id, w]));
export const GRAMMAR_BY_ID = new Map(ALL_GRAMMAR.map((g) => [g.id, g]));

export const lessonWords = (l: Lesson) => ALL_WORDS.filter((w) => w.lesson === l.id);
export const lessonGrammar = (l: Lesson) => ALL_GRAMMAR.filter((g) => g.lesson === l.id);
export const lessonItemIds = (l: Lesson) =>
  l.kind === "vocab" ? lessonWords(l).map((w) => w.id) : lessonGrammar(l).map((g) => g.id);
