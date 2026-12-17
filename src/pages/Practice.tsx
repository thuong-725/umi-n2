import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ALL_GRAMMAR, ALL_WORDS, CONFUSABLES, GRAMMAR_BY_ID, LESSONS, WORD_BY_ID, lessonGrammar, lessonWords } from "../data";
import { buildExam, gradeExam, MODE_LABEL, TYPE_LABEL, type ExamQ } from "../lib/exam";
import { addSession, isDone, newId, recordAnswer, useProgress } from "../lib/progressStore";
import { speak, useSpeech } from "../lib/speech";
import { isKana } from "../lib/types";
import { shuffle } from "../lib/util";
import { Check, EmptyState, Modal, PageHeader } from "../components/kit";
import { Example, Speak, toast } from "../components/ui";
import { useTitle } from "../layout/Layout";
import { fillOptions } from "../screens/GrammarQuiz";
import type { QuizMode, QuizState } from "../nav";
import { NotFound } from "./Placeholder";
import { lessonLabel } from "./LessonsPage";

type PType = QuizMode | "grammar";
const PTYPES: { id: PType; name: string; listen?: boolean; g?: boolean }[] = [
  { id: "mean", name: "Chọn nghĩa" },
  { id: "read", name: "Chọn cách đọc" },
  { id: "kanji", name: "Chọn Kanji" },
  { id: "ctx", name: "Tình huống" },
  { id: "listenWord", name: "🎧 Nghe chọn từ", listen: true },
  { id: "listenMean", name: "🎧 Nghe chọn nghĩa", listen: true },
  { id: "grammar", name: "Ngữ pháp", g: true },
  { id: "mix", name: "Trộn" },
];
const COUNTS: [string, number][] = [["10 câu", 10], ["20 câu", 20], ["30 câu", 30], ["Toàn bộ", 9999]];
const EXAM_N = 30;
const EXAM_MIN = 20;

/* ======================= /luyen-tap ======================= */
export function PracticePage() {
  useTitle("Luyện tập");
  const p = useProgress();
  const nav = useNavigate();
  const { available } = useSpeech();
  const doneIds = LESSONS.filter((l) => isDone(l, p) && (l.kind === "vocab" ? lessonWords(l) : lessonGrammar(l)).length).map((l) => l.id);
  const [sel, setSel] = useState<Set<number>>(() => new Set(doneIds));
  const [type, setType] = useState<PType>("mix");
  const [count, setCount] = useState(1);

  const selL = LESSONS.filter((l) => sel.has(l.id));
  const words = selL.filter((l) => l.kind === "vocab").flatMap(lessonWords);
  const gram = selL.filter((l) => l.kind === "grammar").flatMap(lessonGrammar);
  const ok = (t: (typeof PTYPES)[number]) => (t.g ? gram.length > 0 : words.length > 0) && (!t.listen || available);
  const toggle = (id: number, v: boolean) => {
    const n = new Set(sel);
    if (v) n.add(id);
    else n.delete(id);
    setSel(n);
  };

  const start = () => {
    const t = PTYPES.find((x) => x.id === type)!;
    if (!ok(t)) return toast(t.g ? "Hãy chọn ít nhất một bài ngữ pháp." : "Hãy chọn ít nhất một bài từ vựng.");
    const n = COUNTS[count][1];
    if (type === "grammar") {
      nav(`/on-tap-ngu-phap?bai=${selL.filter((l) => l.kind === "grammar").map((l) => l.id).join(",")}&dang=mix&n=${n}`);
      return;
    }
    let pool = shuffle(words);
    if (type === "read" || type === "kanji") pool = pool.filter((w) => !isKana(w));
    const st: QuizState = {
      lessons: selL.filter((l) => l.kind === "vocab").map((l) => l.id),
      mode: type,
      ids: pool.slice(0, n).map((w) => w.id),
      title: `Luyện tập · ${MODE_LABEL[type]}`,
      back: "/luyen-tap",
    };
    nav("/lam-bai", { state: st });
  };
  const startExam = () => {
    if (!words.length && !gram.length) return toast("Hãy chọn ít nhất một bài.");
    nav(`/luyen-tap/thi-thu?bai=${[...sel].join(",")}`);
  };

  const group = (kind: "vocab" | "grammar") =>
    LESSONS.filter((l) => l.kind === kind).map((l) => {
      const n = (kind === "vocab" ? lessonWords(l) : lessonGrammar(l)).length;
      return (
        <Check key={l.id} checked={sel.has(l.id)} onChange={(v) => toggle(l.id, v)} label={`Chọn bài ${lessonLabel(l)}`}>
          <span className="chk-t"><b>Bài {lessonLabel(l)}</b> <span className="mut">{n} {kind === "vocab" ? "từ" : "mẫu"}{isDone(l, p) ? " · ✓" : ""}</span></span>
        </Check>
      );
    });

  return (
    <div className="wrap screen practice">
      <PageHeader title="Luyện tập" sub="Chọn phạm vi, dạng bài và số câu. Hoặc làm một đề thi thử." right={<Link className="btn sec" to="/luyen-tap/lich-su">🗂 Lịch sử luyện tập</Link>} />
      <section className="glass card">
        <div className="lbl" style={{ marginTop: 0 }}>1. Phạm vi</div>
        <div className="row" style={{ marginTop: 0 }}>
          <button className="chip" onClick={() => setSel(new Set(doneIds))}>Tất cả bài đã xong ({doneIds.length})</button>
          <button className="chip" onClick={() => setSel(new Set())}>Bỏ chọn</button>
        </div>
        <h3 className="sub-h">Từ vựng</h3>
        <div className="chk-grid">{group("vocab")}</div>
        <h3 className="sub-h">Ngữ pháp</h3>
        <div className="chk-grid">{group("grammar")}</div>
        <p className="mut sm">Đã chọn: {words.length} từ, {gram.length} mẫu ngữ pháp.</p>

        <div className="lbl">2. Dạng bài</div>
        <div className="ptypes">
          {PTYPES.map((t) => (
            <button key={t.id} className="chip" aria-pressed={type === t.id} disabled={!ok(t)} onClick={() => setType(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
        {!available && <p className="mut sm">Dạng nghe bị ẩn vì máy chưa có giọng đọc tiếng Nhật.</p>}

        <div className="lbl">3. Số câu</div>
        <div className="chips">
          {COUNTS.map((c, i) => (
            <button key={i} className="chip" aria-pressed={count === i} onClick={() => setCount(i)}>{c[0]}</button>
          ))}
        </div>
        <div className="sticky-go">
          <button className="go" onClick={start}>Bắt đầu luyện tập</button>
        </div>
      </section>

      <section className="glass card exam-card">
        <div>
          <h2>📝 Thi thử</h2>
          <p className="mut">{EXAM_N} câu trộn từ vựng và ngữ pháp trong phạm vi đã chọn, {EXAM_MIN} phút. Không hiện đáp án cho tới khi nộp bài. Kết quả chấm theo từng dạng và lưu vào lịch sử.</p>
        </div>
        <button className="sec" onClick={startExam}>Bắt đầu thi thử</button>
      </section>
    </div>
  );
}

/* ======================= /luyen-tap/thi-thu ======================= */
function QPrompt({ q, lang }: { q: ExamQ; lang: "vi" | "en" | "zh" }) {
  if (q.type === "gfill") {
    const g = GRAMMAR_BY_ID.get(q.itemId)!;
    const [a, b] = g.examples[q.ex!].blank.split("＿＿");
    return <div className="q">{a}<span className="blank">？</span>{b}</div>;
  }
  if (q.type === "gstar") {
    const it = q.star!;
    return (
      <div className="q" style={{ fontSize: 18 }}>
        {it.before}
        <span className="slots">
          {[0, 1, 2, 3].map((s) => <span key={s} className={"slot" + (s === it.star ? " star" : "")}>　</span>)}
        </span>
        {it.after}
        <p className="vi" style={{ fontSize: 14 }}>Mảnh nào đặt vào ô ★?</p>
      </div>
    );
  }
  const w = WORD_BY_ID.get(q.itemId)!;
  if (q.type === "mean") return <div className="q"><span className="big">{w.word}</span>{!isKana(w) && <span className="sub">{w.reading}</span>}</div>;
  if (q.type === "read") return <div className="q"><span className="big">{w.word}</span><span className="sub">Đọc là gì?</span></div>;
  if (q.type === "kanji") return <div className="q">{w.meaning[lang]}<span className="sub">{w.reading} · chữ Hán nào?</span></div>;
  if (q.type === "ctx") {
    const [a, b] = w.example.blank.split("＿＿");
    return <div className="q">{a}<span className="blank">？</span>{b}</div>;
  }
  return (
    <div className="lbtns">
      <button className="big-ear" aria-label="Nghe" onClick={() => speak(w.reading)}>🎧</button>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button onClick={() => speak(w.reading)}>🔁 Nghe lại</button>
        <button onClick={() => speak(w.reading, { slow: true })}>🐢 Nghe chậm</button>
      </div>
    </div>
  );
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function ExamPage() {
  useTitle("Thi thử");
  const p = useProgress();
  const lang = p.settings.lang;
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const { available } = useSpeech();
  const lids = (sp.get("bai") ?? "").split(",").map(Number);
  const qs = useMemo(() => {
    const ls = LESSONS.filter((l) => lids.includes(l.id));
    const words = ls.filter((l) => l.kind === "vocab").flatMap(lessonWords);
    const grammar = ls.filter((l) => l.kind === "grammar").flatMap(lessonGrammar);
    return buildExam({
      words,
      grammar,
      wordPool: words.length >= 12 ? words : ALL_WORDS,
      grammarOptions: (g) => fillOptions(g, grammar.length >= 8 ? grammar : ALL_GRAMMAR),
      lang,
      confusables: CONFUSABLES,
      canListen: available,
      n: EXAM_N,
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [ans, setAns] = useState<(number | null)[]>(() => qs.map(() => null));
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(EXAM_MIN * 60);
  const [confirm, setConfirm] = useState(false);
  const started = useRef(new Date().toISOString());
  const submitted = useRef(false);

  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    const r = gradeExam(qs, ans);
    qs.forEach((q, k) => recordAnswer(q.itemId, ans[k] === q.answer, { leitner: q.type !== "gfill" && q.type !== "gstar" }));
    const id = newId();
    addSession({
      id,
      mode: "exam",
      title: "Thi thử",
      lessonIds: lids,
      total: r.total,
      correct: r.correct,
      startedAt: started.current,
      finishedAt: new Date().toISOString(),
      wrongIds: [...new Set(r.wrong.map((k) => qs[k].itemId))],
      byType: r.byType,
    });
    nav(`/luyen-tap/lich-su/${id}`, { replace: true, state: { exam: { qs, ans } } });
  };

  useEffect(() => {
    const t = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0) {
      toast("Hết giờ! Bài đã được nộp.");
      submit();
    }
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const q = qs[i];
    if (q && (q.type === "listenWord" || q.type === "listenMean")) setTimeout(() => speak(WORD_BY_ID.get(q.itemId)!.reading), 250);
  }, [i, qs]);

  if (!qs.length) return <div className="wrap screen"><EmptyState icon="📝" title="Chưa đủ dữ liệu để tạo đề"><Link className="btn go" to="/luyen-tap">Về Luyện tập</Link></EmptyState></div>;
  const q = qs[i];
  const doneN = ans.filter((a) => a !== null).length;

  return (
    <div className="wrap screen exam">
      <div className="exam-bar glass">
        <span className={"clock" + (left < 60 ? " low" : "")} aria-live="off">⏱ {mmss(Math.max(0, left))}</span>
        <span className="mut">Đã làm {doneN}/{qs.length}</span>
        <button className="go" style={{ margin: 0, minHeight: 44, padding: "0 18px", fontSize: 16 }} onClick={() => (doneN < qs.length ? setConfirm(true) : submit())}>Nộp bài</button>
      </div>
      <div className="glass qbox">
        <span className="tag">Câu {i + 1} · {TYPE_LABEL[q.type]}</span>
        <QPrompt q={q} lang={lang} />
        <div className="opts">
          {q.options.map((o, k) => (
            <button key={o.id} className={"opt" + (ans[i] === k ? " picked" : "")} aria-pressed={ans[i] === k} onClick={() => setAns((a) => a.map((x, j) => (j === i ? k : x)))}>
              <span className="k">{k + 1}</span><span>{o.label}{o.sub && <small>{o.sub}</small>}</span>
            </button>
          ))}
        </div>
        <div className="row exam-nav">
          <button className="sec" disabled={i === 0} onClick={() => setI(i - 1)}>← Câu trước</button>
          <button className="sec" disabled={i === qs.length - 1} onClick={() => setI(i + 1)}>Câu sau →</button>
        </div>
      </div>
      <nav className="qgrid" aria-label="Danh sách câu">
        {qs.map((_, k) => (
          <button key={k} className={(ans[k] !== null ? "on" : "") + (k === i ? " cur" : "")} aria-label={`Câu ${k + 1}${ans[k] !== null ? ", đã làm" : ""}`} onClick={() => setI(k)}>{k + 1}</button>
        ))}
      </nav>
      <Modal
        open={confirm}
        title="Nộp bài?"
        onClose={() => setConfirm(false)}
        actions={<><button className="sec" onClick={() => setConfirm(false)}>Làm tiếp</button><button className="go" style={{ margin: 0 }} onClick={submit}>Nộp bài</button></>}
      >
        Bạn còn {qs.length - doneN} câu chưa làm. Câu chưa làm sẽ tính là sai.
      </Modal>
    </div>
  );
}

/* ======================= /luyen-tap/lich-su ======================= */
const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export function HistoryPage() {
  useTitle("Lịch sử luyện tập");
  const p = useProgress();
  const list = [...p.sessions].reverse();
  return (
    <div className="wrap screen">
      <nav className="crumb"><Link to="/luyen-tap">Luyện tập</Link> <span aria-hidden="true">›</span> Lịch sử</nav>
      <PageHeader title="Lịch sử luyện tập" sub="Bấm vào một lần làm để xem lại các câu sai." />
      {list.length ? (
        <div className="hlist">
          {list.map((s) => {
            const v = pct(s.correct, s.total);
            return (
              <Link key={s.id} to={`/luyen-tap/lich-su/${s.id}`} className="glass hrow">
                <span className={"score-c" + (v >= 80 ? " good" : v >= 60 ? " mid" : " low")}>{v}%</span>
                <span className="hrow-t">
                  <b>{s.mode === "exam" ? "📝 Thi thử" : s.title || MODE_LABEL[s.mode] || s.mode}</b>
                  <span className="mut sm">{fmt(s.finishedAt)} · đúng {s.correct}/{s.total}</span>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState icon="🗂" title="Chưa có lần luyện tập nào">
          <p>Làm một bài trắc nghiệm hoặc thi thử, kết quả sẽ được lưu ở đây.</p>
          <p><Link className="btn go" to="/luyen-tap">Đi luyện tập</Link></p>
        </EmptyState>
      )}
    </div>
  );
}

export function SessionPage() {
  const { sid } = useParams();
  const p = useProgress();
  const nav = useNavigate();
  const s = p.sessions.find((x) => x.id === sid);
  useTitle(s ? `Kết quả · ${s.title}` : "Không tìm thấy");
  const examState = (useLocation().state as { exam?: { qs: ExamQ[]; ans: (number | null)[] } } | null)?.exam;
  if (!s) return <NotFound />;
  const v = pct(s.correct, s.total);
  const lang = p.settings.lang;
  const wrongWords = s.wrongIds.filter((id) => WORD_BY_ID.has(id));
  const wrongGram = s.wrongIds.filter((id) => GRAMMAR_BY_ID.has(id));
  const redo = () => {
    if (wrongWords.length) {
      const st: QuizState = { lessons: [], mode: "mix", ids: wrongWords, title: "Ôn lại câu sai", back: `/luyen-tap/lich-su/${s.id}` };
      nav("/lam-bai", { state: st });
    } else nav(`/on-tap-ngu-phap?ids=${wrongGram.join(",")}&dang=mix`);
  };
  return (
    <div className="wrap screen">
      <nav className="crumb"><Link to="/luyen-tap">Luyện tập</Link> <span aria-hidden="true">›</span> <Link to="/luyen-tap/lich-su">Lịch sử</Link> <span aria-hidden="true">›</span> Kết quả</nav>
      <div className="glass res">
        <div className="pct">{v}%</div>
        <div>
          <h2>{s.mode === "exam" ? "Thi thử" : s.title}</h2>
          <p className="vi">{fmt(s.finishedAt)} · đúng {s.correct}/{s.total} câu</p>
        </div>
      </div>
      {s.byType && Object.keys(s.byType).length > 0 && (
        <section className="glass card">
          <h2>Điểm theo dạng</h2>
          <div className="bytype">
            {Object.entries(s.byType).map(([k, b]) => (
              <div key={k} className="bt">
                <span>{TYPE_LABEL[k] ?? k}</span>
                <div className="prog"><i style={{ width: `${pct(b.c, b.t)}%` }} /></div>
                <b>{b.c}/{b.t}</b>
              </div>
            ))}
          </div>
        </section>
      )}
      {examState && examState.qs.some((q, k) => examState.ans[k] !== q.answer) && (
        <section className="glass card">
          <h2>Các câu sai</h2>
          {examState.qs.map((q, k) => {
            if (examState.ans[k] === q.answer) return null;
            const w = WORD_BY_ID.get(q.itemId), g = GRAMMAR_BY_ID.get(q.itemId);
            const a = examState.ans[k];
            return (
              <div key={k} className="wrong-q">
                <span className="tag">Câu {k + 1} · {TYPE_LABEL[q.type]}</span>
                <QPrompt q={q} lang={lang} />
                <p className="vi">Bạn chọn: <span className="no-t">{a === null ? "(bỏ trống)" : q.options[a].label}</span> · Đáp án: <span className="ok-t">{q.options[q.answer].label}</span></p>
                {w && <p className="vi"><Link to={`/tu-vung/${w.id}`}>{w.word}{isKana(w) ? "" : `（${w.reading}）`}</Link> = {w.meaning[lang]} <Speak text={w.reading} small /></p>}
                {g && <p className="vi"><Link to={`/ngu-phap/${g.id}`}>{g.pattern}</Link> = {g.meaning[lang]}</p>}
                {g && q.type === "gfill" && <Example ja={g.examples[q.ex!].ja} blank={g.examples[q.ex!].blank} />}
              </div>
            );
          })}
        </section>
      )}
      {!examState && s.wrongIds.length > 0 && (
        <section className="glass card">
          <h2>Mục làm sai ({s.wrongIds.length})</h2>
          <div className="rel">
            {s.wrongIds.map((id) => {
              const w = WORD_BY_ID.get(id), g = GRAMMAR_BY_ID.get(id);
              if (w) return <Link key={id} to={`/tu-vung/${id}`} className="rel-i conf"><b>{w.word}</b><span>{w.meaning[lang]}</span></Link>;
              if (g) return <Link key={id} to={`/ngu-phap/${id}`} className="rel-i conf"><b>{g.pattern}</b><span>{g.meaning[lang]}</span></Link>;
              return null;
            })}
          </div>
        </section>
      )}
      <div className="row">
        {s.wrongIds.length > 0 && <button className="go" style={{ margin: 0 }} onClick={redo}>Ôn lại các câu sai</button>}
        <Link className="btn sec" to="/luyen-tap">Luyện tập tiếp</Link>
        <Link className="btn sec" to="/luyen-tap/lich-su">Lịch sử</Link>
      </div>
    </div>
  );
}
