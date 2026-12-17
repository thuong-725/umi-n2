import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LESSONS, lessonGrammar, lessonItemIds, lessonWords } from "../data";
import { isDone, useProgress } from "../lib/progressStore";
import { norm, toRomaji } from "../lib/romaji";
import type { GrammarPoint, Lesson, Word } from "../lib/types";
import { EmptyState, ProgressBar, SearchBox } from "../components/kit";
import { WordRow } from "../components/WordRow";
import { useTitle } from "../layout/Layout";
import { NotFound } from "./Placeholder";
import { lessonLabel, toggleDone, unitOf } from "./LessonsPage";

export const matchWord = (w: Word, q: string) => {
  if (!q) return true;
  const n = norm(q), r = n.replace(/\s/g, "");
  return (
    w.word.includes(q) ||
    w.reading.includes(q) ||
    toRomaji(w.reading).includes(r) ||
    norm(w.meaning.vi).includes(n) ||
    norm(w.meaning.en).includes(n) ||
    w.meaning.zh.includes(q) ||
    (!!w.hanViet && norm(w.hanViet).includes(n))
  );
};
export const matchGrammar = (g: GrammarPoint, q: string) => {
  if (!q) return true;
  const n = norm(q);
  return g.pattern.includes(q) || toRomaji(g.pattern).includes(n.replace(/\s/g, "")) || norm(g.meaning.vi).includes(n) || norm(g.meaning.en).includes(n) || g.meaning.zh.includes(q) || g.connection.includes(q);
};

type Act = { to: string; t: string; d: string; main?: boolean; note?: string };

function activities(l: Lesson, done: boolean): Act[] {
  const b = `/hoc-bai/${l.id}`;
  const note = done ? undefined : "Nên học xong trước";
  if (l.kind === "vocab")
    return [
      { to: `${b}/flashcard`, t: "Flashcard", d: "Lật thẻ, tự chấm nhớ hay chưa" },
      { to: `${b}/ghep-cap`, t: "Ghép cặp", d: "Nối từ với nghĩa, tính giờ" },
      { to: `${b}/dung-sai`, t: "Đúng hay sai?", d: "Phản xạ nhanh trong 6 giây" },
      { to: `${b}/on-tap`, t: "Ôn tập", d: "6 dạng trắc nghiệm, có nghe", main: done, note },
    ];
  return [
    { to: `${b}/flashcard`, t: "Thẻ mẫu ngữ pháp", d: "Cách nối, nghĩa, sắc thái, ví dụ" },
    { to: `${b}/ghep-cap`, t: "Ghép mẫu – nghĩa", d: "Nối mẫu câu với nghĩa" },
    { to: `${b}/dien-mau`, t: "Điền mẫu vào câu", d: "Chọn mẫu đúng cho chỗ trống" },
    { to: `${b}/sap-xep`, t: "Sắp xếp câu ★", d: "Giống đề JLPT" },
    { to: `${b}/on-tap`, t: "Ôn tập", d: "Điền mẫu + sắp xếp câu ★", main: done, note },
  ];
}

export function LessonDetail() {
  const { id } = useParams();
  const p = useProgress();
  const idx = LESSONS.findIndex((x) => String(x.id) === id);
  const l = LESSONS[idx];
  useTitle(l ? `Bài ${lessonLabel(l)} · ${l.title}` : "Không tìm thấy");
  const [q, setQ] = useState("");
  const words = useMemo(() => (l?.kind === "vocab" ? lessonWords(l) : []), [l]);
  const gram = useMemo(() => (l?.kind === "grammar" ? lessonGrammar(l) : []), [l]);
  if (!l) return <NotFound />;

  const ids = lessonItemIds(l);
  const known = ids.filter((x) => p.known[x]).length;
  const done = isDone(l, p);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const fw = words.filter((w) => matchWord(w, q.trim()));
  const fg = gram.filter((g) => matchGrammar(g, q.trim()));

  return (
    <div className="wrap screen">
      <nav className="crumb" aria-label="Đường dẫn"><Link to="/hoc-bai">Học bài</Link> <span aria-hidden="true">›</span> Bài {lessonLabel(l)}</nav>
      <section className={"glass card ld-head" + (done ? " done" : "")}>
        <div className="lh">
          <span className="badge">Bài {lessonLabel(l)}</span>
          <h1>{l.title}</h1>
        </div>
        <div className="lrow-meta">
          <span className={"kind" + (l.kind === "grammar" ? " g" : "")}>{l.kind === "grammar" ? "Ngữ pháp" : "Từ vựng"}</span>
          <span>{ids.length} {unitOf(l)} · số {l.range[0]}–{l.range[1]}</span>
          {done && <span className="done-tag">✓ Đã xong</span>}
        </div>
        <ProgressBar value={known} max={ids.length || 1} label="Tiến độ bài" />
        <span className="mut sm">Đã thuộc {known}/{ids.length} {unitOf(l)}</span>
      </section>

      {!ids.length ? (
        <EmptyState icon="🌱" title="Bài này đang được chuẩn bị dữ liệu" />
      ) : (
        <>
          <div className="acts ld-acts">
            {activities(l, done).map((a) => (
              <Link key={a.to} to={a.to} className={"act" + (a.main ? " main" : "")}>
                <b>{a.t}</b>
                <small>{a.d}</small>
                {a.note && <small className="note">⚠️ {a.note}</small>}
              </Link>
            ))}
          </div>
          {done ? (
            <div className="done-big on">
              <span>✓ Bạn đã học xong bài này</span>
              <button className="undo" onClick={() => toggleDone(l, false)}>Đưa về “Đang học”</button>
            </div>
          ) : (
            <button className="done-b done-big" onClick={() => toggleDone(l, true)}>✓ Tôi học xong bài này</button>
          )}

          <div className="ld-list-h">
            <h2>{l.kind === "vocab" ? "Bảng từ của bài" : "Các mẫu ngữ pháp"}</h2>
            <SearchBox value={q} onChange={setQ} placeholder={l.kind === "vocab" ? "Tìm trong bài: kanji, kana, romaji, nghĩa…" : "Tìm mẫu hoặc nghĩa…"} />
          </div>
          {l.kind === "vocab" ? (
            fw.length ? (
              <div className="wtable glass" role="list" aria-label="Bảng từ">
                <div className="wrow wrow-h" aria-hidden="true">
                  <span>#</span>
                  <span className="wr-main">
                    <span className="wr-w">Từ</span><span className="wr-r">Cách đọc</span><span className="wr-h">Hán Việt</span><span className="wr-m">Nghĩa</span>
                  </span>
                  <span>Trạng thái</span>
                  <span><span className="sr">Nghe</span></span>
                </div>
                {fw.map((w) => <WordRow key={w.id} w={w} p={p} />)}
              </div>
            ) : (
              <EmptyState icon="🔍" title="Không có từ nào khớp" />
            )
          ) : fg.length ? (
            <div className="glist">
              {fg.map((g) => (
                <Link key={g.id} to={`/ngu-phap/${g.id}`} className="glass gitem">
                  <b className="gp">{g.pattern}</b>
                  <span className="gm">{g.meaning[p.settings.lang]}</span>
                  {p.known[g.id] && <span className="st st-known">Đã thuộc</span>}
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon="🔍" title="Không có mẫu nào khớp" />
          )}
        </>
      )}

      <nav className="pager" aria-label="Chuyển bài">
        {prev ? <Link className="btn sec" to={`/hoc-bai/${prev.id}`}>← Bài {lessonLabel(prev)}</Link> : <span />}
        {next ? <Link className="btn sec" to={`/hoc-bai/${next.id}`}>Bài {lessonLabel(next)} →</Link> : <span />}
      </nav>
    </div>
  );
}
