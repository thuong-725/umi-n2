import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ALL_WORDS, CONFUSABLES, LESSONS, WORD_BY_ID } from "../data";
import { setKnown, useProgress } from "../lib/progressStore";
import { isKana } from "../lib/types";
import { EmptyState, PageHeader, SearchBox } from "../components/kit";
import { Chips, Example, Speak, TriMeaning } from "../components/ui";
import { STATUS_LABEL, WordRow, inStatus, statusOf, type WordStatus } from "../components/WordRow";
import { ItemHistory } from "../components/History";
import { useTitle } from "../layout/Layout";
import { matchWord } from "./LessonDetail";
import { NotFound } from "./Placeholder";
import { TOPICS } from "../data/topics";
import type { QuizState } from "../nav";

const POS = [...new Set(ALL_WORDS.map((w) => w.pos).filter(Boolean))] as string[];
const VLESSONS = LESSONS.filter((l) => l.kind === "vocab");
const PAGE = 50;

export function VocabPage() {
  useTitle("Từ vựng");
  const p = useProgress();
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const bai = sp.get("bai") ?? "all";
  const st = (sp.get("tt") ?? "all") as WordStatus | "all";
  const pos = sp.get("loai") ?? "all";
  const [shown, setShown] = useState(PAGE);
  const upd = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (!v || v === "all") n.delete(k);
    else n.set(k, v);
    setSp(n, { replace: true });
    setShown(PAGE);
  };

  const list = useMemo(
    () =>
      ALL_WORDS.filter(
        (w) =>
          (bai === "all" || String(w.lesson) === bai) &&
          (pos === "all" || w.pos === pos) &&
          (st === "all" || inStatus(w.id, p, st)) &&
          matchWord(w, q.trim()),
      ),
    [q, bai, st, pos, p],
  );

  return (
    <div className="wrap screen">
      <PageHeader title="Từ vựng" sub={`Tra cứu ${ALL_WORDS.length} từ theo kanji, kana, romaji hoặc nghĩa VI / EN / 中.`} />
      <nav className="topic-links" aria-label="Chuyên đề">
        <span className="mut sm">Chuyên đề:</span>
        {TOPICS.map((t) => <Link key={t.slug} className="chip" to={`/chuyen-de/${t.slug}`}>{t.icon} {t.title}</Link>)}
      </nav>
      <SearchBox value={q} onChange={(v) => upd("q", v)} placeholder="Ví dụ: 給料, きゅうりょう, kyuuryou, lương, salary…" />
      <div className="filters">
        <div className="f-row"><span className="f-l">Bài</span>
          <Chips<string> items={[["all", "Tất cả"], ...VLESSONS.map((l) => [String(l.id), `Bài ${l.id}`] as [string, string])]} value={bai} onChange={(v) => upd("bai", v)} />
        </div>
        <div className="f-row"><span className="f-l">Trạng thái</span>
          <Chips<string> items={[["all", "Tất cả"], ...(Object.keys(STATUS_LABEL) as WordStatus[]).map((k) => [k, STATUS_LABEL[k]] as [string, string])]} value={st} onChange={(v) => upd("tt", v)} />
        </div>
        <div className="f-row"><span className="f-l">Loại từ</span>
          <Chips<string> items={[["all", "Tất cả"], ...POS.map((x) => [x, x] as [string, string])]} value={pos} onChange={(v) => upd("loai", v)} />
        </div>
      </div>
      <p className="mut sm" aria-live="polite">{list.length} từ</p>
      {list.length ? (
        <>
          <div className="wtable glass" role="list" aria-label="Kết quả tìm kiếm">
            {list.slice(0, shown).map((w) => <WordRow key={w.id} w={w} p={p} />)}
          </div>
          {shown < list.length && <button className="sec more" onClick={() => setShown((s) => s + PAGE)}>Xem thêm ({list.length - shown})</button>}
        </>
      ) : (
        <EmptyState icon="🔍" title="Không tìm thấy từ nào">Thử bỏ bớt bộ lọc hoặc gõ cách khác (ví dụ romaji “kyuuryou”).</EmptyState>
      )}
    </div>
  );
}

export function WordPage() {
  const { id = "" } = useParams();
  const p = useProgress();
  const nav = useNavigate();
  const w = WORD_BY_ID.get(id);
  useTitle(w ? `${w.word} · Từ vựng` : "Không tìm thấy");
  if (!w) return <NotFound />;
  const lang = p.settings.lang;
  const lesson = LESSONS.find((l) => l.id === w.lesson);
  const conf = CONFUSABLES.filter(([a, b]) => a === w.word || b === w.word)
    .map(([a, b]) => (a === w.word ? b : a))
    .map((x) => ALL_WORDS.find((y) => y.word === x))
    .filter(Boolean) as typeof ALL_WORDS;
  const sameGroup = ALL_WORDS.filter((x) => x.group === w.group && x.id !== w.id && !conf.includes(x)).slice(0, 8);
  const i = ALL_WORDS.indexOf(w);
  const prev = ALL_WORDS[i - 1], next = ALL_WORDS[i + 1];
  const st = statusOf(w.id, p);
  const quiz: QuizState = { lessons: [], mode: "mix", ids: [w.id], title: `Ôn từ ${w.word}`, back: `/tu-vung/${w.id}` };

  return (
    <div className="wrap screen">
      <nav className="crumb" aria-label="Đường dẫn"><Link to="/tu-vung">Từ vựng</Link> <span aria-hidden="true">›</span> {w.word}</nav>
      <div className="detail-g">
        <div>
          <section className="glass card wd-head">
            <div className="wd-top">
              <div>
                <div className="wd-w">{w.word}</div>
                {!isKana(w) && <div className="wd-r">{w.reading}</div>}
              </div>
              <Speak text={w.reading} label={`Nghe ${w.word}`} />
            </div>
            <div className="lrow-meta">
              {w.hanViet && <span className="hv-tag">{w.hanViet}</span>}
              {w.pos && <span>{w.pos}</span>}
              {lesson && <Link to={`/hoc-bai/${lesson.id}`}>Bài {lesson.id} · số {w.no}</Link>}
              <span className={"st st-" + st}>{STATUS_LABEL[st]}</span>
            </div>
            <div className="wd-mean">{w.meaning[lang]}</div>
            <TriMeaning m={w.meaning} />
          </section>

          <section className="glass card">
            <h2>Câu ví dụ</h2>
            <Example ja={w.example.ja} blank={w.example.blank} />
            <p className="vi">{w.example[lang]}</p>
            <details className="tri">
              <summary>▸ Bản dịch VI / EN / 中</summary>
              <dl><dt>VI</dt><dd>{w.example.vi}</dd><dt>EN</dt><dd>{w.example.en}</dd><dt>中</dt><dd>{w.example.zh}</dd></dl>
            </details>
          </section>

          {(conf.length > 0 || sameGroup.length > 0) && (
            <section className="glass card">
              {conf.length > 0 && (
                <>
                  <h2>Dễ nhầm với</h2>
                  <div className="rel">
                    {conf.map((x) => <Link key={x.id} to={`/tu-vung/${x.id}`} className="rel-i conf"><b>{x.word}</b><span>{x.meaning[lang]}</span></Link>)}
                  </div>
                </>
              )}
              {sameGroup.length > 0 && (
                <>
                  <h2 style={{ marginTop: conf.length ? 14 : 0 }}>Cùng nhóm nghĩa</h2>
                  <div className="rel">
                    {sameGroup.map((x) => <Link key={x.id} to={`/tu-vung/${x.id}`} className="rel-i"><b>{x.word}</b><span>{x.meaning[lang]}</span></Link>)}
                  </div>
                </>
              )}
            </section>
          )}
        </div>
        <aside>
          <ItemHistory id={w.id} p={p} />
          <div className="side-acts">
            <button className={p.known[w.id] ? "sec" : "go"} style={{ margin: 0 }} onClick={() => setKnown(w.id, !p.known[w.id])}>
              {p.known[w.id] ? "Bỏ đánh dấu đã thuộc" : "✓ Đánh dấu đã thuộc"}
            </button>
            <button className="sec" onClick={() => nav("/lam-bai", { state: quiz })}>Ôn nhanh từ này</button>
          </div>
        </aside>
      </div>
      <nav className="pager" aria-label="Chuyển từ">
        {prev ? <Link className="btn sec" to={`/tu-vung/${prev.id}`}>← {prev.word}</Link> : <span />}
        {next ? <Link className="btn sec" to={`/tu-vung/${next.id}`}>{next.word} →</Link> : <span />}
      </nav>
    </div>
  );
}
