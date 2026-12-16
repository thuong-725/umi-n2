import type { QType } from "./lib/quiz";

export type QuizMode = QType | "mix";
export type GrammarMode = "fill" | "order" | "mix";

export type Screen =
  | { name: "home" }
  | { name: "settings" }
  | { name: "flash"; lessons: number[] }
  | { name: "match"; lessons: number[] }
  | { name: "speed"; lessons: number[] }
  | { name: "setup"; lessons: number[] }
  | { name: "quiz"; lessons: number[]; mode: QuizMode; ids: string[]; title: string }
  | { name: "gquiz"; lessons: number[]; mode: GrammarMode };

export type Go = (s: Screen) => void;
