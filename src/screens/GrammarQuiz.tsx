import { useEffect, useMemo, useState } from "react";
import { ALL_GRAMMAR, GRAMMAR_BY_ID, LESSONS, lessonGrammar } from "../data";
import { requeue } from "../lib/quiz";
import { recordAnswer, useProgress } from "../lib/progressStore";
import { useSessionLog } from "../lib/useSessionLog";
import type { GrammarPoint, StarItem } from "../lib/types";
import { shuffle } from "../lib/util";
import { BackBar, Speak, useKeys } from "../components/ui";
import { GrammarDetail, bare } from "../components/grammar";
import type { Go, GrammarMode } from "../nav";

type Q =
  | { kind: "fill"; g: GrammarPoint; ex: number }
  | { kind: "order"; g: GrammarPoint; item: StarItem };

const TITLE: Record<GrammarMode, string> = { fill: "Điền mẫu vào câu", order: "Sắp xếp câu ★", mix: "Ôn tập ngữ pháp" };

function makeQ(g: GrammarPoint, mode: GrammarMode): Q {
  const canOrder = !!g.order?.length;
  const kind = mode === "order" && canOrder ? "order" : mode === "mix" && canOrder && Math.random() < 0.4 ? "order" : "fill";
  if (kind === "order") return { kind, g, item: g.order![Math.floor(Math.random() * g.order!.length)] };
  return { kind: "fill", g, ex: Math.floor(Math.random() * g.examples.length) };
}

/** 3 mẫu gây nhiễu: ưu tiên `similar`, rồi cùng bài, rồi toàn bộ; không trùng chữ. */
export function fillOptions(g: GrammarPoint, pool: GrammarPoint[]): GrammarPoint[] {
  const seen = new Set([bare(g.pattern)]);
  const out: GrammarPoint[] = [];
  const add = (x?: GrammarPoint) => {
    if (!x || out.length >= 3 || seen.has(bare(x.pattern))) return;
    seen.add(bare(x.pattern));
    out.push(x);
  };
  shuffle(g.similar ?? []).forEach((id) => add(GRAMMAR_BY_ID.get(id)));
  shuffle(pool.filter((x) => x.lesson === g.lesson)).forEach(add);
  shuffle(pool).forEach(add);
  return shuffle([g, ...out]);
}

export function GrammarQuiz({ lessons, mode, go, limit, ids }: { lessons: number[]; mode: GrammarMode; go: Go; limit?: number; ids?: string[] }) {
  const p = useProgress();
  const lang = p.settings.lang;
  const items = useMemo(
    () => (ids?.length ? ids.map((x) => GRAMMAR_BY_ID.get(x)!).filter(Boolean) : LESSONS.filter((l) => lessons.includes(l.id)).flatMap(lessonGrammar)),
    [lessons, ids],
  );
  const pool = items.length >= 8 ? items : ALL_GRAMMAR;
  const build = () => shuffle(items.filter((g) => mode !== "order" || g.order?.length)).slice(0, limit ?? 9999).map((g) => makeQ(g, mode));

  const [Q, setQ] = useState<Q[]>(build);
  const [qi, setQi] = useState(0);
  const [right, setRight] = useState(0);
  const [total, setTotal] = useState(0);
  const [wrong, setWrong] = useState<Map<string, GrammarPoint>>(new Map());
  // fill
  const [chosen, setChosen] = useState<number | null>(null);
  // order
  const [placed, setPlaced] = useState<number[]>([]); // chỉ số mảnh gốc theo thứ tự đặt
  const [starPick, setStarPick] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const log = useSessionLog();

  const cur = Q[qi];
  const finished = qi >= Q.length;
  const opts = useMemo(() => (cur?.kind === "fill" ? fillOptions(cur.g, pool) : []), [cur, qi]); // eslint-disable-line
  const shuffledPieces = useMemo(() => (cur?.kind === "order" ? shuffle([0, 1, 2, 3]) : []), [cur, qi]); // eslint-disable-line

  const finish = (good: boolean) => {
    setTotal((t) => t + 1);
    log.mark(cur.kind === "fill" ? "gfill" : "gorder", good);
    recordAnswer(cur.g.id, good, { leitner: false });
    if (good) setRight((r) => r + 1);
    else {
      setWrong((m) => new Map(m).set(cur.g.id, cur.g));
      setQ((q) => requeue(q, qi, makeQ(cur.g, mode)));
    }
  };
  const chooseFill = (i: number) => {
    if (chosen !== null || cur?.kind !== "fill") return;
    setChosen(i);
    finish(opts[i].id === cur.g.id);
  };
  const orderGood = cur?.kind === "order" && placed.every((x, i) => x === i) && starPick === cur.item.star;
  const checkOrder = () => {
    if (answered || placed.length < 4 || starPick === null) return;
    setAnswered(true);
    finish(orderGood);
  };
  const next = () => {
    setChosen(null); setPlaced([]); setStarPick(null); setAnswered(false);
    setQi((x) => x + 1);
    window.scrollTo(0, 0);
  };
  const restart = () => {
    setQ(build()); setQi(0); setRight(0); setTotal(0); setWrong(new Map()); log.reset();
    setChosen(null); setPlaced([]); setStarPick(null); setAnswered(false);
  };
  const done = cur?.kind === "fill" ? chosen !== null : answered;

  useKeys((e) => {
    if (finished || !cur) return;
    if (cur.kind === "fill" && chosen === null && e.key >= "1" && e.key <= "4" && opts[+e.key - 1]) chooseFill(+e.key - 1);
    else if (done && e.key === "Enter") { e.preventDefault(); next(); }
    else if (cur.kind === "order" && !answered && e.key === "Enter") { e.preventDefault(); checkOrder(); }
  }, [cur, chosen, opts, done, answered, placed, starPick, finished]);

  useEffect(() => {
    if (finished && Q.length) log.save({ mode: mode === "mix" ? "grammar" : mode === "fill" ? "gfill" : "gorder", title: TITLE[mode], lessonIds: lessons, total, correct: right, wrongIds: [...wrong.keys()] });
  });
  if (!Q.length)
    return (
      <section className="wrap screen">
        <BackBar onBack={() => go({ name: "home" })} />
        <div className="glass res"><p>Bài này chưa có dữ liệu cho dạng bài này.</p></div>
      </section>
    );

  if (finished) {
    const pct = total ? Math.round((right / total) * 100) : 0;
    const ws = [...wrong.values()];
    return (
      <section className="wrap screen">
        <div className="glass res">
          <div className="pct">{pct}%</div>
          <div>
            <h2>{pct >= 90 ? "Rất tốt! Nắm chắc mẫu rồi." : pct >= 70 ? "Khá ổn, xem lại vài mẫu nữa." : "Cần ôn lại thêm một lượt."}</h2>
            <p className="vi">Đúng {right}/{total} lượt. {ws.length} mẫu từng làm sai.</p>
          </div>
        </div>
        {ws.length > 0 && (
          <>
            <div className="lbl">Mẫu cần ôn lại</div>
            <div className="wl">
              {ws.map((g) => <div key={g.id} className="glass"><b>{g.pattern}</b><span>{g.meaning[lang]}</span></div>)}
            </div>
          </>
        )}
        <div className="row">
          <button className="go" style={{ margin: 0 }} onClick={restart}>Làm lại</button>
          <button className="sec" onClick={() => go({ name: "home" })}>Quay lại</button>
        </div>
      </section>
    );
  }

  const { g } = cur;
  return (
    <section className="wrap screen">
      <BackBar onBack={() => go({ name: "home" })} right={`Câu ${qi + 1}/${Q.length} · Đúng ${right}`} />
      <div className="qbar"><i style={{ width: `${(qi / Q.length) * 100}%` }} /></div>
      <div className="glass qbox">
        <span className="tag">{cur.kind === "fill" ? "Điền mẫu ngữ pháp" : "Sắp xếp câu ★"}{mode === "mix" ? ` · ${TITLE.mix}` : ""}</span>

        {cur.kind === "fill" && (() => {
          const ex = g.examples[cur.ex];
          const [a, b] = ex.blank.split("＿＿");
          return (
            <>
              <div className="q">{a}<span className="blank">？</span>{b}</div>
              <p className="vi">{ex[lang]}</p>
              <div className="opts">
                {opts.map((o, i) => {
                  const cls = ["opt", chosen !== null && o.id === g.id ? "ok" : "", chosen === i && o.id !== g.id ? "no" : ""];
                  return (
                    <button key={o.id} className={cls.join(" ")} disabled={chosen !== null} onClick={() => chooseFill(i)}>
                      <span className="k">{i + 1}</span><span>{bare(o.pattern)}</span>
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()}

        {cur.kind === "order" && (() => {
          const it = cur.item;
          const full = it.before + it.pieces.join("") + it.after;
          return (
            <>
              <div className="q" style={{ fontSize: 18 }}>
                {it.before}
                <span className="slots">
                  {[0, 1, 2, 3].map((s) => (
                    <button
                      key={s}
                      className={"slot" + (s === it.star ? " star" : "") + (placed[s] !== undefined ? " filled" : "")}
                      disabled={answered || placed[s] === undefined}
                      onClick={() => { setPlaced((pl) => pl.slice(0, s)); setStarPick(null); }}
                      aria-label={placed[s] !== undefined ? `Bỏ mảnh ${it.pieces[placed[s]]}` : `Ô trống ${s + 1}`}
                    >
                      {placed[s] !== undefined ? it.pieces[placed[s]] : "　"}
                    </button>
                  ))}
                </span>
                {it.after}
              </div>
              <p className="vi">Chạm các mảnh theo đúng thứ tự (chạm ô đã điền để bỏ). Ô ★ là ô thứ {it.star + 1}.</p>
              <div className="pieces">
                {shuffledPieces.map((pi) => (
                  <button key={pi} className="chip" disabled={answered || placed.includes(pi)} onClick={() => setPlaced((pl) => [...pl, pi])}>
                    {it.pieces[pi]}
                  </button>
                ))}
              </div>
              {placed.length === 4 && (
                <>
                  <div className="lbl">Mảnh nào nằm ở ô ★?</div>
                  <div className="opts">
                    {[0, 1, 2, 3].map((pi, i) => {
                      const cls = ["opt", answered && pi === it.star ? "ok" : "", answered && starPick === pi && pi !== it.star ? "no" : ""];
                      return (
                        <button key={pi} className={cls.join(" ")} aria-pressed={starPick === pi} disabled={answered} onClick={() => setStarPick(pi)}>
                          <span className="k">{i + 1}</span><span>{it.pieces[pi]}</span>
                        </button>
                      );
                    })}
                  </div>
                  {!answered && <button className="next" disabled={starPick === null} onClick={checkOrder}>Kiểm tra</button>}
                </>
              )}
              {answered && (
                <div className="gex">
                  <div className="ja exrow"><p className="ex">{full}</p><Speak text={full} small label="Nghe câu" /></div>
                  <p className="vi">{it[lang]}</p>
                  <p className="vi">★ = {it.pieces[it.star]}</p>
                </div>
              )}
            </>
          );
        })()}

        {done && (
          <>
            <div className={"fb" + ((cur.kind === "fill" ? opts[chosen!]?.id === g.id : orderGood) ? "" : " bad")} aria-live="polite">
              <h3>{(cur.kind === "fill" ? opts[chosen!]?.id === g.id : orderGood) ? "Chính xác!" : "Chưa đúng, mẫu này sẽ quay lại sau."}</h3>
              <GrammarDetail g={g} open={false} examples={2} />
            </div>
            <button className="next" autoFocus onClick={next}>Câu tiếp →</button>
          </>
        )}
      </div>
      <p className="keys">Phím tắt: {cur.kind === "fill" ? "1–4 để chọn" : "Enter để kiểm tra"}, Enter để sang câu tiếp.</p>
    </section>
  );
}
