import { useEffect } from "react";
import { Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { LESSONS } from "../data";
import { setRecent } from "../lib/progressStore";
import { useTitle } from "../layout/Layout";
import { useGo, type GrammarMode, type QuizState } from "../nav";
import { Flash } from "../screens/Flash";
import { GrammarQuiz } from "../screens/GrammarQuiz";
import { Match } from "../screens/Match";
import { Quiz, ReviewSetup } from "../screens/Review";
import { Speed } from "../screens/Speed";
import { NotFound } from "./Placeholder";

const NAMES: Record<string, string> = {
  flashcard: "Flashcard", "ghep-cap": "Ghép cặp", "dung-sai": "Đúng hay sai", "on-tap": "Ôn tập",
  "dien-mau": "Điền mẫu vào câu", "sap-xep": "Sắp xếp câu ★",
};

/** /hoc-bai/:id/:act — mọi hoạt động học của một bài. */
export function LessonActivity() {
  const { id, act = "" } = useParams();
  const go = useGo();
  const l = LESSONS.find((x) => String(x.id) === id);
  useTitle(l ? `${NAMES[act] ?? "Học"} · Bài ${l.kind === "grammar" ? `NP${l.id - 100}` : l.id}` : "Không tìm thấy");
  useEffect(() => {
    if (l) setRecent(l.id);
  }, [l]);
  if (!l || !NAMES[act]) return <NotFound />;
  const L = [l.id];
  const key = `${l.id}-${act}`;
  if (act === "flashcard") return <Flash key={key} lessons={L} go={go} />;
  if (act === "ghep-cap") return <Match key={key} lessons={L} go={go} />;
  if (l.kind === "vocab") {
    if (act === "dung-sai") return <Speed key={key} lessons={L} go={go} />;
    if (act === "on-tap") return <ReviewSetup key={key} lessons={L} go={go} />;
  } else {
    const mode: GrammarMode | null = act === "dien-mau" ? "fill" : act === "sap-xep" ? "order" : act === "on-tap" ? "mix" : null;
    if (mode) return <GrammarQuiz key={key} lessons={L} mode={mode} go={go} />;
  }
  return <NotFound />;
}

const parseIds = (s: string | null) => (s ?? "").split(",").map(Number).filter((n) => LESSONS.some((l) => l.id === n));

/** /on-tap?bai=1,2 — ôn nhiều bài từ vựng. */
export function MultiReview() {
  useTitle("Ôn tập");
  const [sp] = useSearchParams();
  const ids = parseIds(sp.get("bai"));
  if (!ids.length) return <Navigate to="/hoc-bai" replace />;
  return <ReviewSetup key={ids.join()} lessons={ids} go={useGo()} />;
}

/** /on-tap-ngu-phap?bai=101,102&dang=mix */
export function MultiGrammar() {
  useTitle("Ôn ngữ pháp");
  const [sp] = useSearchParams();
  const go = useGo();
  const ids = parseIds(sp.get("bai"));
  const items = (sp.get("ids") ?? "").split(",").filter(Boolean);
  const n = Number(sp.get("n")) || undefined;
  const d = sp.get("dang");
  const mode: GrammarMode = d === "fill" || d === "order" ? d : "mix";
  if (!ids.length && !items.length) return <Navigate to="/luyen-tap" replace />;
  return <GrammarQuiz key={sp.toString()} lessons={ids} ids={items} limit={n} mode={mode} go={go} />;
}

/** /lam-bai — đề trắc nghiệm, danh sách câu truyền qua history state (F5 vẫn giữ). */
export function QuizPage() {
  const st = useLocation().state as QuizState | null;
  useTitle(st?.title ?? "Làm bài");
  const go = useGo();
  if (!st?.ids?.length) return <Navigate to="/luyen-tap" replace />;
  return <Quiz key={st.ids.join() + st.mode} {...st} go={go} />;
}
