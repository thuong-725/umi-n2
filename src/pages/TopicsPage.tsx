import { useNavigate, useParams, Link } from "react-router-dom";
import { TOPICS, topicWords, type Topic } from "../data/topics";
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
      <PageHeader title="Chuyên đề" sub="Các bộ từ gom theo chủ điểm: Katakana, từ láy, từ gần nghĩa dễ nhầm. Mỗi bộ đều xem được từng từ và luyện tập riêng." />
      <div className="topic-grid">
        {TOPICS.map((t) => {
          const ws = topicWords(t);
          const k = knownCount(ws, p);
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
