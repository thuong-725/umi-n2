import { useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ALL_GRAMMAR, GRAMMAR_BY_ID, LESSONS, lessonGrammar } from "../data";
import { setKnown, useProgress } from "../lib/progressStore";
import type { GrammarPoint } from "../lib/types";
import { EmptyState, PageHeader, SearchBox } from "../components/kit";
import { Chips, Example, Speak, TriMeaning } from "../components/ui";
import { ItemHistory } from "../components/History";
import { useTitle } from "../layout/Layout";
import { matchGrammar } from "./LessonDetail";
import { NotFound } from "./Placeholder";

const GLESSONS = LESSONS.filter((l) => l.kind === "grammar");
const unitName = (id: number) => `Unit ${String(id - 100).padStart(2, "0")}`;

export function GrammarPage() {
  useTitle("Ngữ pháp");
  const p = useProgress();
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const bai = sp.get("bai") ?? "all";
  const upd = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (!v || v === "all") n.delete(k);
    else n.set(k, v);
    setSp(n, { replace: true });
  };
  const groups = useMemo(
    () =>
      GLESSONS.filter((l) => bai === "all" || String(l.id) === bai)
        .map((l) => ({ l, items: lessonGrammar(l).filter((g) => matchGrammar(g, q.trim())) }))
        .filter((x) => x.items.length),
    [q, bai],
  );
  const n = groups.reduce((s, g) => s + g.items.length, 0);

  return (
    <div className="wrap screen">
      <PageHeader title="Ngữ pháp" sub={`${ALL_GRAMMAR.length} mẫu ngữ pháp N2, chia theo ${GLESSONS.length} bài. Câu ví dụ do Umi tự biên soạn.`} />
      <SearchBox value={q} onChange={(v) => upd("q", v)} placeholder="Tìm mẫu (〜わけ), nghĩa (mặc dù), cách nối…" />
      <div className="filters">
        <div className="f-row"><span className="f-l">Bài</span>
          <Chips<string> items={[["all", "Tất cả"], ...GLESSONS.map((l) => [String(l.id), unitName(l.id)] as [string, string])]} value={bai} onChange={(v) => upd("bai", v)} />
        </div>
      </div>
      <p className="mut sm" aria-live="polite">{n} mẫu</p>
      {groups.length ? (
        groups.map(({ l, items }) => (
          <section key={l.id} className="gsec">
            <div className="sh">
              <h2>{unitName(l.id)}</h2>
              <Link to={`/hoc-bai/${l.id}`} className="mut sm">Học bài NP{l.id - 100} →</Link>
            </div>
            <div className="glist">
              {items.map((g) => (
                <Link key={g.id} to={`/ngu-phap/${g.id}`} className="glass gitem">
                  <b className="gp">{g.pattern}</b>
                  <span className="gm">{g.meaning[p.settings.lang]}</span>
                  {p.known[g.id] && <span className="st st-known">Đã thuộc</span>}
                  {(p.weak[g.id] ?? 0) > 0 && <span className="st st-weak">Hay sai</span>}
                </Link>
              ))}
            </div>
          </section>
        ))
      ) : (
        <EmptyState icon="🔍" title="Không tìm thấy mẫu nào" />
      )}
    </div>
  );
}

export function GrammarPointPage() {
  const { id = "" } = useParams();
  const p = useProgress();
  const g = GRAMMAR_BY_ID.get(id);
  useTitle(g ? `${g.pattern} · Ngữ pháp` : "Không tìm thấy");
  if (!g) return <NotFound />;
  const lang = p.settings.lang;
  const sim = (g.similar ?? []).map((x) => GRAMMAR_BY_ID.get(x)).filter(Boolean) as GrammarPoint[];
  const i = ALL_GRAMMAR.indexOf(g);
  const prev = ALL_GRAMMAR[i - 1], next = ALL_GRAMMAR[i + 1];
  const order = g.order?.[0];
  const full = order ? order.before + order.pieces.join("") + order.after : "";

  return (
    <div className="wrap screen">
      <nav className="crumb" aria-label="Đường dẫn"><Link to="/ngu-phap">Ngữ pháp</Link> <span aria-hidden="true">›</span> {g.pattern}</nav>
      <div className="detail-g">
        <div>
          <section className="glass card">
            <div className="gpat">{g.pattern}</div>
            <div className="gcon">{g.connection}</div>
            <div className="lrow-meta"><Link to={`/hoc-bai/${g.lesson}`}>{unitName(g.lesson)} · bài NP{g.lesson - 100}</Link></div>
            <div className="wd-mean">{g.meaning[lang]}</div>
            <TriMeaning m={g.meaning} />
            {g.nuance && <div className="gnu">💡 {g.nuance}</div>}
          </section>
          <section className="glass card">
            <h2>Câu ví dụ</h2>
            {g.examples.map((e, k) => (
              <div className="gex" key={k}>
                <div className="ja"><Example ja={e.ja} blank={e.blank} /></div>
                <p className="vi">{e[lang]}</p>
                <details className="tri"><summary>▸ VI / EN / 中</summary><dl><dt>VI</dt><dd>{e.vi}</dd><dt>EN</dt><dd>{e.en}</dd><dt>中</dt><dd>{e.zh}</dd></dl></details>
              </div>
            ))}
            {order && (
              <div className="gex">
                <div className="lbl" style={{ marginTop: 0 }}>Câu trong bài sắp xếp ★</div>
                <div className="exrow"><p className="ex">{full}</p><Speak text={full} small label="Nghe câu" /></div>
                <p className="vi">{order[lang]}</p>
              </div>
            )}
          </section>
          {sim.length > 0 && (
            <section className="glass card">
              <h2>Dễ nhầm với</h2>
              <div className="rel">
                {sim.map((x) => <Link key={x.id} to={`/ngu-phap/${x.id}`} className="rel-i conf"><b>{x.pattern}</b><span>{x.meaning[lang]}</span></Link>)}
              </div>
            </section>
          )}
        </div>
        <aside>
          <ItemHistory id={g.id} p={p} leitner={false} />
          <div className="side-acts">
            <button className={p.known[g.id] ? "sec" : "go"} style={{ margin: 0 }} onClick={() => setKnown(g.id, !p.known[g.id])}>
              {p.known[g.id] ? "Bỏ đánh dấu đã thuộc" : "✓ Đánh dấu đã thuộc"}
            </button>
            <Link className="btn sec" to={`/hoc-bai/${g.lesson}/dien-mau`}>Luyện bài này</Link>
          </div>
        </aside>
      </div>
      <nav className="pager" aria-label="Chuyển mẫu">
        {prev ? <Link className="btn sec" to={`/ngu-phap/${prev.id}`}>← {prev.pattern}</Link> : <span />}
        {next ? <Link className="btn sec" to={`/ngu-phap/${next.id}`}>{next.pattern} →</Link> : <span />}
      </nav>
    </div>
  );
}
