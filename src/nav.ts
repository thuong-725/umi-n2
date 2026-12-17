import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { QType } from "./lib/quiz";

export type QuizMode = QType | "mix";
export type GrammarMode = "fill" | "order" | "mix";

/** Các màn chơi cũ vẫn gọi go(Screen); hook useGo đổi Screen thành đường dẫn. */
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

export const ACT_PATH = {
  flash: "flashcard",
  match: "ghep-cap",
  speed: "dung-sai",
  setup: "on-tap",
  fill: "dien-mau",
  order: "sap-xep",
  mix: "on-tap",
} as const;

export type QuizState = { lessons: number[]; mode: QuizMode; ids: string[]; title: string };

export function pathOf(s: Screen): string {
  const one = "lessons" in s && s.lessons.length === 1 ? s.lessons[0] : null;
  const many = "lessons" in s ? s.lessons.join(",") : "";
  switch (s.name) {
    case "home": return "/hoc-bai";
    case "settings": return "/cai-dat";
    case "flash": case "match": case "speed":
      return `/hoc-bai/${one}/${ACT_PATH[s.name]}`;
    case "setup": return one !== null ? `/hoc-bai/${one}/on-tap` : `/on-tap?bai=${many}`;
    case "gquiz": return one !== null ? `/hoc-bai/${one}/${ACT_PATH[s.mode]}` : `/on-tap-ngu-phap?bai=${many}&dang=${s.mode}`;
    case "quiz": return "/lam-bai";
  }
}

export function useGo(): Go {
  const nav = useNavigate();
  return useCallback(
    (s: Screen) => {
      if (s.name === "quiz") {
        const st: QuizState = { lessons: s.lessons, mode: s.mode, ids: s.ids, title: s.title };
        nav("/lam-bai", { state: st });
      } else nav(pathOf(s));
    },
    [nav],
  );
}
