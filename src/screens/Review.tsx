import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ALL_WORDS, CONFUSABLES, LESSONS, WORD_BY_ID, lessonWords } from "../data";
import { filterPart, groupsOf } from "../lib/pool";
import { pickDistractors, pickType, requeue, type QType } from "../lib/quiz";
import { speak, useSpeech } from "../lib/speech";
import { recordAnswer, useProgress } from "../lib/progressStore";
import { useSessionLog } from "../lib/useSessionLog";
import { isKana, type Word } from "../lib/types";
import { shuffle } from "../lib/util";
import { BackBar, PartPicker, Speak, WordDetail, toast, useKeys, type Part } from "../components/ui";
import type { Go, QuizMode } from "../nav";

const MODES: { id: QuizMode; name: string; d: string; listen?: boolean }[] = [
  { id: "mean", name: "Chọn nghĩa", d: "Nhìn Kanji, chọn nghĩa" },
  { id: "read", name: "Chọn cách đọc", d: "Nhìn Kanji, chọn hiragana" },
  { id: "kanji", name: "Chọn Kanji", d: "Nhìn nghĩa + cách đọc, chọn chữ" },
  { id: "ctx", name: "Tình huống ngắn", d: "Điền từ hợp với câu" },
  { id: "listenWord", name: "Nghe chọn từ", d: "Nghe phát âm, chọn từ đúng", listen: true },
  { id: "listenMean", name: "Nghe chọn nghĩa", d: "Nghe phát âm, chọn nghĩa", listen: true },
  { id: "mix", name: "Trộn tất cả các dạng", d: "Giống đề thi thật" },
];
const TAGS: Record<QType, string> = {
  mean: "Chọn nghĩa", read: "Chọn cách đọc", kanji: "Chọn Kanji", ctx: "Tình huống",
  listenWord: "Nghe chọn từ", listenMean: "Nghe chọn nghĩa",
};
const COUNTS: [string, number][] = [["10 câu", 10], ["20 câu", 20], ["Toàn bộ", 999]];

const wordsOf = (lessons: number[]) => LESSONS.filter((l) => lessons.includes(l.id)).flatMap(lessonWords);

/* ======================= Màn hình chọn dạng bài ======================= */
export function ReviewSetup({ lessons, go }: { lessons: number[]; go: Go }) {
  const p = useProgress();
  const { available } = useSpeech();
  const all = useMemo(() => wordsOf(lessons), [lessons]);
  const [mode, setMode] = useState<QuizMode>("mean");
  const [part, setPart] = useState<Part>("all");
  const [count, setCount] = useState(0);
  const weakN = all.filter((w) => (p.weak[w.id] ?? 0) > 0).length;
  const groups = groupsOf(all).map((g) => ({ from: String(g[0].no), to: String(g[g.length - 1].no) }));
  const title = lessons.length > 1 ? "Ôn tất cả từ vựng đã học" : `Ôn tập · ${LESSONS.find((l) => l.id === lessons[0])?.title}`;

  const start = () => {
    let pool = shuffle(filterPart(all, part, p));
    if (mode === "read" || mode === "kanji") pool = pool.filter((w) => !isKana(w));
    pool = pool.slice(0, COUNTS[count][1]);
    if (!pool.length) return toast("Nhóm này chưa có từ nào.");
    go({ name: "quiz", lessons, mode, ids: pool.map((w) => w.id), title });
  };

  return (
    <section className="wrap screen">
      <BackBar onBack={() => go({ name: "home" })} />
      <h2 className="title2">{title}</h2>
      <div className="lbl">1. Dạng bài</div>
      <div className="modes">
        {MODES.map((m) => (
          <button key={m.id} className="mode glass" aria-pressed={mode === m.id} disabled={m.listen && !available} onClick={() => setMode(m.id)}>
            <b>{m.listen ? "🎧 " : ""}{m.name}</b>
            <span>{m.listen && !available ? "Máy này chưa có giọng đọc tiếng Nhật" : m.d}</span>
          </button>
        ))}
      </div>
      <div className="lbl">2. Nhóm từ</div>
      <PartPicker groups={groups} extra={[["unk", "Chưa thuộc"], ...(weakN ? [["weak", `Từ hay sai (${weakN})`] as [Part, string]] : [])]} value={part} onChange={setPart} total={all.length} />
      <div className="lbl">3. Số câu</div>
      <div className="chips">
        {COUNTS.map((c, i) => (
          <button key={i} className="chip" aria-pressed={count === i} onClick={() => setCount(i)}>{c[0]}</button>
        ))}
      </div>
      <button className="go" onClick={start}>Bắt đầu ôn</button>
    </section>
  );
}

/* ======================= Màn hình làm bài ======================= */
type Item = { w: Word; type: QType };

export function Quiz({ lessons, mode, ids, title, go, scope: scopeIds }: { lessons: number[]; mode: QuizMode; ids: string[]; title: string; go: Go; scope?: string[] }) {
  const p = useProgress();
  const lang = p.settings.lang;
  const { available } = useSpeech();
  const scope = useMemo(() => {
    // Bộ chuyên đề (ví dụ Katakana) lấy đáp án nhiễu trong chính bộ đó, để không lộ đáp án.
    const own = (scopeIds ?? []).map((id) => WORD_BY_ID.get(id)).filter((w): w is Word => !!w);
    if (own.length >= 12) return own;
    const ws = wordsOf(lessons);
    return ws.length >= 12 ? ws : ALL_WORDS;
  }, [lessons, scopeIds]);
  const make = () => shuffle(ids.map((id) => WORD_BY_ID.get(id)!).filter(Boolean)).map((w) => ({ w, type: pickType(w, mode, available) }));

  const [run, setRun] = useState(0);
  const [Q, setQ] = useState<Item[]>(make);
  const [qi, setQi] = useState(0);
  const [right, setRight] = useState(0);
  const [total, setTotal] = useState(0);
  const [wrong, setWrong] = useState<Map<string, Word>>(new Map());
  const [chosen, setChosen] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const log = useSessionLog();
  const top = useRef<HTMLDivElement>(null);

  const cur = Q[qi];
  const finished = qi >= Q.length;
  const opts = useMemo(
    () => (cur ? shuffle([cur.w, ...pickDistractors(cur.w, cur.type, scope, { lang, confusables: CONFUSABLES })]) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cur, qi, run],
  );

  // tự phát âm khi sang câu mới
  useEffect(() => {
    if (!cur) return;
    setHint(false);
    if (cur.type.startsWith("listen")) setTimeout(() => speak(cur.w.reading), 250);
    else if (p.settings.autoRead && (cur.type === "mean" || cur.type === "kanji")) speak(cur.w.reading);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qi, run]);

  const choose = (i: number) => {
    if (chosen !== null || !cur) return;
    setChosen(i);
    setTotal((t) => t + 1);
    log.mark(cur.type, opts[i].id === cur.w.id);
    const good = opts[i].id === cur.w.id;
    recordAnswer(cur.w.id, good);
    if (good) setRight((r) => r + 1);
    else {
      setWrong((m) => new Map(m).set(cur.w.id, cur.w));
      setQ((q) => requeue(q, qi, { w: cur.w, type: mode === "mix" ? pickType(cur.w, mode, available) : cur.type }));
    }
    if (p.settings.autoRead && cur.type === "ctx") speak(cur.w.example.ja);
  };
  const next = () => {
    setChosen(null);
    setQi((x) => x + 1);
    window.scrollTo(0, 0);
  };
  const restart = (newIds?: string[]) => {
    if (newIds) return go({ name: "quiz", lessons, mode, ids: newIds, title: "Ôn riêng từ sai" });
    setQ(make()); setQi(0); setRight(0); setTotal(0); setWrong(new Map()); setChosen(null); setRun((r) => r + 1); log.reset();
  };

  useKeys((e) => {
    if (finished) return;
    if (chosen === null && e.key >= "1" && e.key <= "4" && opts[+e.key - 1]) choose(+e.key - 1);
    else if (chosen !== null && e.key === "Enter") { e.preventDefault(); next(); }
    else if (cur?.type.startsWith("listen") && (e.key === "r" || e.key === "R")) speak(cur.w.reading);
  }, [chosen, opts, finished, cur]);

  useEffect(() => {
    if (finished) log.save({ mode, title, lessonIds: lessons, total, correct: right, wrongIds: [...wrong.keys()] });
  });
  if (finished) {
    const pct = total ? Math.round((right / total) * 100) : 0;
    const ws = [...wrong.values()];
    return (
      <section className="wrap screen">
        <div className="glass res">
          <div className="pct">{pct}%</div>
          <div>
            <h2>{pct >= 90 ? "Rất tốt! Nhớ chắc rồi." : pct >= 70 ? "Khá ổn, ôn thêm vài từ nữa." : "Cần ôn lại thêm một lượt."}</h2>
            <p className="vi">Đúng {right}/{total} lượt (tính cả câu gặp lại). {ws.length} từ từng chọn sai.</p>
          </div>
        </div>
        {ws.length > 0 && (
          <>
            <div className="lbl">Từ cần ôn lại</div>
            <div className="wl">
              {ws.map((w) => (
                <div key={w.id} className="glass"><b>{w.word}</b><span>{isKana(w) ? "" : w.reading + " · "}{w.meaning[lang]}</span></div>
              ))}
            </div>
          </>
        )}
        <div className="row">
          <button className="go" style={{ margin: 0 }} onClick={() => restart()}>Làm lại</button>
          {ws.length > 0 && <button className="sec" onClick={() => restart(ws.map((w) => w.id))}>Ôn riêng từ sai</button>}
          <button className="sec" onClick={() => go({ name: "home" })}>Quay lại</button>
        </div>
      </section>
    );
  }

  const { w, type } = cur;
  const listen = type.startsWith("listen");
  let q: ReactNode = null;
  if (type === "mean") q = <><span className="big">{w.word}</span>{!isKana(w) && <span className="sub">{w.reading}</span>}</>;
  if (type === "read") q = <><span className="big">{w.word}</span><span className="sub">Đọc là gì?</span></>;
  if (type === "kanji") q = <>{w.meaning[lang]}<span className="sub">{w.reading} · chữ Hán nào?</span></>;
  if (type === "ctx") {
    const [a, b] = w.example.blank.split("＿＿");
    q = <>{a}<span className="blank">？</span>{b}</>;
  }
  if (listen)
    q = (
      <div className="lbtns">
        <button className="big-ear" aria-label="Nghe lại" onClick={() => speak(w.reading)}>🎧</button>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button onClick={() => speak(w.reading)}>🔁 Nghe lại</button>
          <button onClick={() => speak(w.reading, { slow: true })}>🐢 Nghe chậm</button>
        </div>
      </div>
    );

  const optLabel = (o: Word) => {
    if (type === "mean" || type === "listenMean") return <span>{o.meaning[lang]}</span>;
    if (type === "read") return <span>{o.reading}</span>;
    return <span>{o.word}{(type === "ctx" || type === "listenWord") && !isKana(o) && <small>{o.reading}</small>}</span>;
  };
  const good = chosen !== null && opts[chosen].id === w.id;
  const picked = chosen !== null ? opts[chosen] : null;

  return (
    <section className="wrap screen" ref={top}>
      <BackBar onBack={() => go({ name: "home" })} right={`Câu ${qi + 1}/${Q.length} · Đúng ${right}`} />
      <div className="qbar"><i style={{ width: `${(qi / Q.length) * 100}%` }} /></div>
      <div className="glass qbox">
        <span className="tag">{TAGS[type]} · {title}</span>
        <div className="q" style={listen ? { textAlign: "center" } : undefined}>{q}</div>
        {type === "ctx" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Speak text={w.example.blank.replace("＿＿", "、")} small label="Nghe câu hỏi" />
            {!hint ? <button className="hint" onClick={() => setHint(true)}>Xem bản dịch gợi ý</button> : <p className="vi">{w.example[lang]}</p>}
          </div>
        )}
        <div className="opts">
          {opts.map((o, i) => {
            const cls = ["opt", chosen !== null && o.id === w.id ? "ok" : "", chosen === i && o.id !== w.id ? "no" : ""];
            return (
              <button key={o.id} className={cls.join(" ")} disabled={chosen !== null} onClick={() => choose(i)}>
                <span className="k">{i + 1}</span>{optLabel(o)}
              </button>
            );
          })}
        </div>
        {chosen !== null && (
          <>
            <div className={"fb" + (good ? "" : " bad")} aria-live="polite">
              <h3>{good ? "Chính xác!" : "Chưa đúng, từ này sẽ quay lại sau."}</h3>
              <WordDetail w={w} />
              {!good && picked && (
                <p className="vi" style={{ marginTop: 8 }}>
                  Bạn chọn: {picked.word}{isKana(picked) ? "" : `（${picked.reading}）`} = {picked.meaning[lang]}
                </p>
              )}
            </div>
            <button className="next" autoFocus onClick={next}>Câu tiếp →</button>
          </>
        )}
      </div>
      <p className="keys">Phím tắt: 1–4 để chọn, Enter để sang câu tiếp{listen ? ", R để nghe lại" : ""}.</p>
    </section>
  );
}
