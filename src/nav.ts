import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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

export type QuizState = { lessons: number[]; mode: QuizMode; ids: string[]; title: string; back?: string; scope?: string[] };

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

/** Trang để "quay lại" từ màn chơi hiện tại. */
export function backPath(pathname: string, state: unknown): string {
  const m = pathname.match(/^\/hoc-bai\/(\d+)\//);
  if (m) return `/hoc-bai/${m[1]}`;
  const st = state as QuizState | null;
  if (pathname === "/lam-bai") {
    if (st?.back) return st.back;
    if (st?.lessons?.length === 1) return `/hoc-bai/${st.lessons[0]}`;
    return st?.lessons?.length ? "/luyen-tap" : "/";
  }
  if (pathname.startsWith("/on-tap")) return "/luyen-tap";
  return "/";
}

export function useGo(): Go {
  const nav = useNavigate();
  const loc = useLocation();
  return useCallback(
    (s: Screen) => {
      if (s.name === "home") return nav(backPath(loc.pathname, loc.state));
      if (s.name === "quiz") {
        const prev = loc.state as QuizState | null;
        const back = loc.pathname === "/lam-bai" ? prev?.back : loc.pathname + loc.search;
        const st: QuizState = { lessons: s.lessons, mode: s.mode, ids: s.ids, title: s.title, back, scope: prev?.scope };
        nav("/lam-bai", { state: st });
      } else nav(pathOf(s));
    },
    [nav, loc],
  );
}
