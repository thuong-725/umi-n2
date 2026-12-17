import { useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { TOPICS, appWordOf, topicWords, type SynItem, type SynTerm, type Topic } from "../data/topics";
import { useProgress } from "../lib/progressStore";
import type { Word } from "../lib/types";
import type { QuizState } from "../nav";
import { PageHeader, ProgressBar } from "../components/kit";
import { WordRow, statusOf } from "../components/WordRow";
import { useTitle } from "../layout/Layout";
import { NotFound } from "./Placeholder";

const knownCount = (ws: Word[], p: ReturnType<typeof useProgress>) => ws.filter((w) => statusOf(w.id, p) === "known").length;

function useStart(t: Topic) {
  const nav = useNavigate();
  const scope = topicWords(t).map((w) => w.id);
  return (ws: Word[], title: string) => {
    const st: QuizState = { lessons: [], mode: "mix", ids: ws.map((w) => w.id), title, back: `/chuyen-de/${t.slug}`, scope };
    nav("/lam-bai", { state: st });
  };
}

export function TopicsPage() {
  useTitle("Chuyên đề");
  const p = useProgress();
  return (
    <div className="wrap screen">
      <PageHeader title="Chuyên đề" sub="Các bộ từ gom theo chủ điểm: Katakana, từ láy, từ dễ nhầm, từ đồng nghĩa. Mỗi bộ đều xem được từng từ và luyện tập riêng." />
      <div className="topic-grid">
        {TOPICS.map((t) => {
          const ws = topicWords(t);
          const k = knownCount(ws, p);
          const syn = t.sections.flatMap((s) => s.syn ?? []);
          if (syn.length)
            return (
              <Link key={t.slug} to={`/chuyen-de/${t.slug}`} className="glass card topic-card">
                <span className="topic-ic" aria-hidden="true">{t.icon}</span>
                <b>{t.title}</b>
                <span className="mut sm">{t.desc}</span>
                <span className="topic-peek" lang="ja">{syn.slice(0, 3).map((i) => i.words.map((x) => x.w).join("＝")).join("・")}…</span>
                <span className="mut sm">{syn.length} cặp đồng nghĩa · có bài luyện</span>
              </Link>
            );
          return (
            <Link key={t.slug} to={`/chuyen-de/${t.slug}`} className="glass card topic-card">
              <span className="topic-ic" aria-hidden="true">{t.icon}</span>
              <b>{t.title}</b>
              <span className="mut sm">{t.desc}</span>
              <span className="topic-peek" lang="ja">{ws.slice(0, 5).map((w) => w.word).join("・")}…</span>
              <ProgressBar value={k} max={ws.length} label={`${t.title}: đã thuộc ${k}/${ws.length}`} />
              <span className="mut sm">{ws.length} từ · đã thuộc {k}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function TopicPage() {
  const { slug = "" } = useParams();
  const t = TOPICS.find((x) => x.slug === slug);
  useTitle(t ? `${t.title} · Chuyên đề` : "Không tìm thấy");
  if (!t) return <NotFound />;
  return <TopicBody t={t} />;
}

function TopicBody({ t }: { t: Topic }) {
  const syn = t.sections.flatMap((s) => s.syn ?? []);
  if (syn.length) return <SynBody t={t} items={syn} />;
  return <WordTopicBody t={t} />;
}

function WordTopicBody({ t }: { t: Topic }) {
  const p = useProgress();
  const start = useStart(t);
  const all = topicWords(t);
  const k = knownCount(all, p);
  return (
    <div className="wrap screen">
      <nav className="crumb" aria-label="Đường dẫn"><Link to="/chuyen-de">Chuyên đề</Link> <span aria-hidden="true">›</span> {t.title}</nav>
      <PageHeader
        title={<>{t.icon} {t.title}</>}
        sub={`${t.desc} ${all.length} từ · đã thuộc ${k}.`}
        right={<button className="btn pri" onClick={() => start(all, `Chuyên đề · ${t.title}`)}>🎯 Luyện cả bộ</button>}
      />
      {t.sections.map((s) => (
        <section key={s.title} className="topic-sec">
          <div className="topic-sec-h">
            <h2>{s.title} <span className="mut sm">({s.words.length})</span></h2>
            {s.words.length >= 4 && !s.pairs && (
              <button className="btn sec" onClick={() => start(s.words, `${t.title} · ${s.title}`)}>Luyện phần này</button>
            )}
          </div>
          {s.note && <p className="mut sm">{s.note}</p>}
          {s.pairs ? (
            <div className="pairs">
              {s.pairs.map(([a, b]) => (
                <div key={a.id + b.id} className="glass pair">
                  {[a, b].map((w) => (
                    <Link key={w.id} to={`/tu-vung/${w.id}`} className="pair-w">
                      <b lang="ja">{w.word}</b>
                      <span className="mut sm" lang="ja">{w.word === w.reading ? "" : w.reading}</span>
                      <span>{w.meaning[p.settings.lang]}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="wtable glass" role="list" aria-label={s.title}>
              {s.words.map((w) => <WordRow key={w.id} w={w} p={p} showNo={false} />)}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

/** Một từ trong nhóm đồng nghĩa: có trong app thì bấm được để xem chi tiết. */
function Term({ t }: { t: SynTerm }) {
  const w = appWordOf(t);
  const inner = (
    <>
      <b lang="ja">{t.w}</b>
      {t.r && <small lang="ja">{t.r}</small>}
    </>
  );
  return w ? <Link className="syn-t" to={`/tu-vung/${w.id}`} title="Xem trong Từ vựng">{inner}</Link> : <span className="syn-t">{inner}</span>;
}

function SynBody({ t, items }: { t: Topic; items: SynItem[] }) {
  const [quiz, setQuiz] = useState(false);
  return (
    <div className="wrap screen">
      <nav className="crumb" aria-label="Đường dẫn"><Link to="/chuyen-de">Chuyên đề</Link> <span aria-hidden="true">›</span> {t.title}</nav>
      <PageHeader
        title={<>{t.icon} {t.title}</>}
        sub={`${t.desc} ${items.length} cặp. Từ gạch chân có trong phần Từ vựng, bấm để xem chi tiết.`}
        right={<button className="btn pri" onClick={() => setQuiz((q) => !q)}>{quiz ? "📋 Xem danh sách" : "🎯 Luyện chọn từ đồng nghĩa"}</button>}
      />
      {quiz ? (
        <SynQuiz items={items} onDone={() => setQuiz(false)} />
      ) : (
        t.sections.map((s) => (
          <section key={s.title} className="topic-sec">
            <div className="topic-sec-h"><h2>{s.title} <span className="mut sm">({s.syn?.length ?? 0})</span></h2></div>
            <ol className="syn-list" aria-label={s.title}>
              {(s.syn ?? []).map((i) => (
                <li key={i.no} className="glass syn">
                  <span className="syn-no">{i.no}</span>
                  <div className="syn-ws">
                    {i.words.map((x, j) => (
                      <span key={x.w} className="syn-w">{j > 0 && <span className="syn-eq" aria-label="đồng nghĩa với">＝</span>}<Term t={x} /></span>
                    ))}
                  </div>
                  <div className="syn-vi">{i.vi}{i.note && <span className="mut sm"> · {i.note}</span>}</div>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </div>
  );
}

const shuffle = <T,>(a: T[]) => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const QN = 10;
type Q = { item: SynItem; ask: SynTerm; opts: SynTerm[]; right: string };
function makeQuiz(items: SynItem[]): Q[] {
  return shuffle(items).slice(0, QN).map((item) => {
    const [ask, ...same] = item.words;
    const right = same[Math.floor(Math.random() * same.length)];
    const banned = new Set(item.words.map((x) => x.w));
    const wrong = shuffle(items.filter((o) => o !== item && !o.words.some((x) => banned.has(x.w))))
      .map((o) => o.words[1 + Math.floor(Math.random() * (o.words.length - 1))])
      .filter((x, i, a) => a.findIndex((y) => y.w === x.w) === i)
      .slice(0, 3);
    return { item, ask, right: right.w, opts: shuffle([right, ...wrong]) };
  });
}

/** Bài luyện kiểu JLPT 言い換え: chọn từ gần nghĩa nhất với từ được hỏi. */
function SynQuiz({ items, onDone }: { items: SynItem[]; onDone: () => void }) {
  const [seed, setSeed] = useState(0);
  const qs = useMemo(() => makeQuiz(items), [items, seed]);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const restart = () => { setSeed((x) => x + 1); setI(0); setPick(null); setScore(0); };
  if (i >= qs.length)
    return (
      <div className="glass card syn-q">
        <h2>Kết quả: {score}/{qs.length} câu đúng {score === qs.length ? "🎉" : score >= qs.length * 0.7 ? "👍" : "💪"}</h2>
        <div className="syn-q-act">
          <button className="btn pri" onClick={restart}>Làm lượt khác</button>
          <button className="btn ghost" onClick={onDone}>Xem danh sách</button>
        </div>
      </div>
    );
  const q = qs[i];
  const choose = (w: string) => {
    if (pick) return;
    setPick(w);
    if (w === q.right) setScore((x) => x + 1);
  };
  return (
    <div className="glass card syn-q">
      <p className="mut sm">Câu {i + 1}/{qs.length} · Chọn từ có nghĩa gần nhất</p>
      <div className="syn-ask" lang="ja"><b>{q.ask.w}</b>{q.ask.r && <small>{q.ask.r}</small>}</div>
      <div className="opts syn-opts">
        {q.opts.map((o) => (
          <button
            key={o.w}
            className={"opt" + (pick ? (o.w === q.right ? " ok" : o.w === pick ? " no" : "") : "")}
            disabled={!!pick && o.w !== q.right && o.w !== pick}
            onClick={() => choose(o.w)}
            lang="ja"
          >
            {o.w}
            {pick && o.r && <small> （{o.r}）</small>}
          </button>
        ))}
      </div>
      {pick && (
        <div className={"syn-fb " + (pick === q.right ? "ok" : "bad")} role="status">
          <b>{pick === q.right ? "✓ Đúng rồi!" : "✗ Chưa đúng."}</b>{" "}
          <span lang="ja">{q.item.words.map((x) => x.w).join(" ＝ ")}</span>: {q.item.vi}
          {q.item.note && <span className="mut sm"> · {q.item.note}</span>}
          <div><button className="btn pri" onClick={() => { setI(i + 1); setPick(null); }}>{i + 1 < qs.length ? "Câu tiếp →" : "Xem kết quả"}</button></div>
        </div>
      )}
    </div>
  );
}
