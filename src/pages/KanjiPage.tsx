import { useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ALL_WORDS } from "../data";
import { kanjiKey, useKanji, type Kanji } from "../data/kanji";
import { setKnown, useProgress } from "../lib/progressStore";
import { norm, toRomaji } from "../lib/romaji";
import { EmptyState, ErrorState, PageHeader, SearchBox, Skeleton } from "../components/kit";
import { Speak } from "../components/ui";
import { useTitle } from "../layout/Layout";
import { NotFound } from "./Placeholder";

/** カタカナ → ひらがな, để tìm âm On bằng romaji hoặc hiragana. */
const hira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const kunPlain = (k: string) => k.replace(/[.\-]/g, "");

export const matchKanji = (k: Kanji, q: string) => {
  if (!q) return true;
  const n = norm(q), r = n.replace(/\s/g, ""), h = hira(q);
  const reads = [...k.on.map(hira), ...k.kun.map(kunPlain)];
  return (
    k.char === q ||
    (!!k.hanViet && norm(k.hanViet).split(/\s*\/\s*/).some((x) => x === n || x.startsWith(n))) ||
    reads.some((x) => x.includes(h) || toRomaji(x) === r) ||
    norm(k.meaning.vi).includes(n) ||
    norm(k.meaning.en).includes(n) ||
    k.words.some((w) => w.w.includes(q))
  );
};

/** Hiển thị kun: "つめ.たい" → "つめ(たい)". */
const showKun = (k: string) => {
  const [a, b] = k.split(".");
  return b ? `${a}(${b})` : a;
};

function Tile({ k, known }: { k: Kanji; known: boolean }) {
  return (
    <Link to={`/kanji/${encodeURIComponent(k.char)}`} className={"ktile" + (known ? " known" : "")} aria-label={`${k.char} ${k.hanViet ?? ""}, ${k.meaning.vi}`}>
      <span className="kc" lang="ja">{k.char}</span>
      <span className="kh">{k.hanViet ?? "—"}</span>
    </Link>
  );
}

const byChapter = (list: Kanji[]) => {
  const m = new Map<number, Map<number, Kanji[]>>();
  for (const k of list) {
    if (!m.has(k.chapter)) m.set(k.chapter, new Map());
    const ls = m.get(k.chapter)!;
    if (!ls.has(k.lesson)) ls.set(k.lesson, []);
    ls.get(k.lesson)!.push(k);
  }
  return [...m.entries()].map(([ch, ls]) => ({ ch, lessons: [...ls.entries()].map(([no, ks]) => ({ no, ks })) }));
};

export function KanjiPage() {
  useTitle("Kanji");
  const p = useProgress();
  const { list, error, retry } = useKanji();
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  const open = new Set((sp.get("mo") ?? "").split(",").filter(Boolean).map(Number));
  const upd = (key: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (!v) n.delete(key);
    else n.set(key, v);
    setSp(n, { replace: true });
  };
  const toggle = (id: number) => {
    const n = new Set(open);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    upd("mo", [...n].sort((a, b) => a - b).join(","));
  };
  const chapters = useMemo(() => (list ? byChapter(list) : []), [list]);
  const found = useMemo(() => (list && q.trim() ? list.filter((k) => matchKanji(k, q.trim())) : []), [list, q]);
  const searching = q.trim().length > 0;
  const nLessons = chapters.reduce((s, c) => s + c.lessons.length, 0);
  const knownAll = list ? list.filter((k) => p.known[kanjiKey(k.char)]).length : 0;

  return (
    <div className="wrap screen">
      <PageHeader
        title="Kanji N2"
        sub={list ? `${list.length} chữ Hán, chia theo ${chapters.length} chương · ${nLessons} bài, mỗi bài gom các chữ có hình dạng giống nhau. Đã thuộc ${knownAll}/${list.length}.` : "Đang tải danh sách Kanji…"}
      />
      <SearchBox value={q} onChange={(v) => upd("q", v)} placeholder="Tìm chữ (調), âm Hán Việt (dieu), âm đọc (ちょう / cho), nghĩa…" />
      {error ? (
        <ErrorState message="Không tải được dữ liệu Kanji." onRetry={retry} />
      ) : !list ? (
        <Skeleton rows={6} />
      ) : searching ? (
        <>
          <p className="mut sm" aria-live="polite">Tìm thấy {found.length} chữ</p>
          {found.length ? (
            <div className="kgrid">{found.map((k) => <Tile key={k.char} k={k} known={!!p.known[kanjiKey(k.char)]} />)}</div>
          ) : (
            <EmptyState icon="🔍" title="Không tìm thấy chữ nào">Thử gõ âm Hán Việt không dấu, ví dụ “dieu”, hoặc nghĩa tiếng Việt.</EmptyState>
          )}
        </>
      ) : (
        <div className="units">
          {chapters.map(({ ch, lessons }) => {
            const all = lessons.flatMap((l) => l.ks);
            const known = all.filter((k) => p.known[kanjiKey(k.char)]).length;
            const isOpen = open.has(ch);
            const done = known === all.length;
            return (
              <section key={ch} className={"glass unit" + (isOpen ? " open" : "") + (done ? " done" : "")}>
                <button className="unit-h" aria-expanded={isOpen} aria-controls={`kc-${ch}`} onClick={() => toggle(ch)}>
                  <span className="badge">C{ch}</span>
                  <span className="unit-t">
                    <b>Chương {ch}</b>
                    <span className="mut sm">
                      Bài {lessons[0].no}–{lessons[lessons.length - 1].no} · {all.length} chữ · đã thuộc {known}/{all.length}
                      {done && " · ✓ Đã xong"}
                    </span>
                    <span className="unit-peek" lang="ja">{all.map((k) => k.char).join("")}</span>
                  </span>
                  <span className="chev" aria-hidden="true">▾</span>
                </button>
                {isOpen && (
                  <div id={`kc-${ch}`} className="unit-b">
                    {lessons.map(({ no, ks }) => (
                      <div key={no} className="klesson">
                        <h3 className="klesson-h">Bài {no}</h3>
                        <div className="kgrid">{ks.map((k) => <Tile key={k.char} k={k} known={!!p.known[kanjiKey(k.char)]} />)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function KanjiDetail() {
  const { char = "" } = useParams();
  const p = useProgress();
  const { list, error, retry } = useKanji();
  const i = list ? list.findIndex((k) => k.char === char) : -1;
  const k = list?.[i];
  useTitle(k ? `${k.char} · Kanji` : "Kanji");
  const appWords = useMemo(() => ALL_WORDS.filter((w) => w.word.includes(char)).slice(0, 12), [char]);
  if (error) return <div className="wrap screen"><ErrorState message="Không tải được dữ liệu Kanji." onRetry={retry} /></div>;
  if (!list) return <div className="wrap screen"><Skeleton rows={6} /></div>;
  if (!k) return <NotFound />;
  const id = kanjiKey(k.char);
  const known = !!p.known[id];
  const same = list.filter((x) => x.lesson === k.lesson && x.char !== k.char);
  const prev = list[i - 1], next = list[i + 1];

  return (
    <div className="wrap screen">
      <nav className="crumb" aria-label="Đường dẫn">
        <Link to="/kanji">Kanji</Link> <span aria-hidden="true">›</span> <Link to={`/kanji?mo=${k.chapter}`}>Chương {k.chapter}</Link> <span aria-hidden="true">›</span> {k.char}
      </nav>
      <div className="detail-g">
        <div>
          <section className="glass card kcard">
            <div className="kbig" lang="ja">{k.char}</div>
            <div className="kinfo">
              <div className="khv">{k.hanViet ?? "—"}</div>
              <div className="wd-mean">{k.meaning.vi}</div>
              <div className="mut sm">{k.meaning.en}</div>
              <dl className="kreads">
                <dt>Âm On</dt>
                <dd lang="ja">{k.on.length ? k.on.join("、") : "—"}</dd>
                <dt>Âm Kun</dt>
                <dd lang="ja">{k.kun.length ? k.kun.map(showKun).join("、") : "—"}</dd>
              </dl>
              <div className="lrow-meta">Chương {k.chapter} · Bài {k.lesson}</div>
            </div>
          </section>
          <section className="glass card">
            <h2>Từ ghép thường gặp</h2>
            <ul className="kwords">
              {k.words.map((w) => (
                <li key={w.w}>
                  <span className="kw" lang="ja">{w.w}</span>
                  <span className="kr" lang="ja">{w.r}</span>
                  <span className="kv">{w.vi}</span>
                  <Speak text={w.r} small label={`Nghe ${w.w}`} />
                </li>
              ))}
            </ul>
          </section>
          {appWords.length > 0 && (
            <section className="glass card">
              <h2>Từ vựng trong Umi có chữ {k.char}</h2>
              <div className="rel">
                {appWords.map((w) => (
                  <Link key={w.id} to={`/tu-vung/${w.id}`} className="rel-i">
                    <b lang="ja">{w.word}</b>
                    <span>{w.reading} · {w.meaning[p.settings.lang]}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside>
          {same.length > 0 && (
            <section className="glass card">
              <h2>Cùng bài (dễ nhầm hình)</h2>
              <div className="kgrid">{same.map((x) => <Tile key={x.char} k={x} known={!!p.known[kanjiKey(x.char)]} />)}</div>
            </section>
          )}
          <div className="side-acts">
            <button className={known ? "sec" : "go"} style={{ margin: 0 }} onClick={() => setKnown(id, !known)}>
              {known ? "Bỏ đánh dấu đã thuộc" : "✓ Đánh dấu đã thuộc"}
            </button>
          </div>
          <div className="pn">
            {prev ? <Link className="btn sec" to={`/kanji/${encodeURIComponent(prev.char)}`}>← {prev.char}</Link> : <span />}
            {next ? <Link className="btn sec" to={`/kanji/${encodeURIComponent(next.char)}`}>{next.char} →</Link> : <span />}
          </div>
        </aside>
      </div>
    </div>
  );
}
