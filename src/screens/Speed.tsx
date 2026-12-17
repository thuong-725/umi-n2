import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ALL_WORDS, CONFUSABLES, LESSONS, lessonWords } from "../data";
import { filterPart, groupsOf } from "../lib/pool";
import { pickDistractors } from "../lib/quiz";
import { speak } from "../lib/speech";
import { getProgress, recordAnswer, useProgress } from "../lib/progressStore";
import { isKana, type Word } from "../lib/types";
import { shuffle } from "../lib/util";
import { BackBar, PartPicker, useKeys, type Part } from "../components/ui";
import type { Go } from "../nav";

const SPT = 6000;
type Q = { w: Word; m: string; tr: boolean };

export function Speed({ lessons, go }: { lessons: number[]; go: Go }) {
  const p = useProgress();
  const lang = p.settings.lang;
  const lesson = LESSONS.find((l) => l.id === lessons[0])!;
  const all = useMemo(() => lessonWords(lesson), [lesson]);
  const [part, setPart] = useState<Part>("all");
  const [round, setRound] = useState(0);
  const [qs, setQs] = useState<Q[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [miss, setMiss] = useState<Word[]>([]);
  const [fb, setFb] = useState<{ good: boolean; timeout: boolean } | null>(null);
  const [left, setLeft] = useState(1);
  const t0 = useRef(0);

  useEffect(() => {
    const pool = all.length >= 12 ? all : ALL_WORDS;
    const q = shuffle(filterPart(all, part, getProgress())).slice(0, 20).map((w) => {
      const tr = Math.random() < 0.5;
      const d = tr ? null : pickDistractors(w, "mean", pool, { lang, confusables: CONFUSABLES, n: 1 })[0];
      return { w, m: d ? d.meaning[lang] : w.meaning[lang], tr: tr || !d };
    });
    setQs(q);
    setI(0); setScore(0); setStreak(0); setBest(0); setMiss([]); setFb(null);
  }, [round, part, all, lang]);

  const cur = qs[i];
  const done = qs.length > 0 && i >= qs.length;

  const answer = useCallback(
    (a: boolean | null) => {
      if (!cur || fb) return;
      const good = a === cur.tr;
      recordAnswer(cur.w.id, good);
      if (good) {
        const s = streak + 1;
        setStreak(s);
        setBest((b) => Math.max(b, s));
        setScore((x) => x + 10 + Math.min(s - 1, 5) * 2);
      } else {
        setStreak(0);
        setMiss((m) => [...m, cur.w]);
      }
      setFb({ good, timeout: a === null });
      setTimeout(() => { setFb(null); setI((x) => x + 1); }, good ? 800 : 1900);
    },
    [cur, fb, streak],
  );

  // đồng hồ đếm ngược cho mỗi câu
  useEffect(() => {
    if (!cur || fb) return;
    t0.current = Date.now();
    setLeft(1);
    if (p.settings.autoRead) speak(cur.w.reading);
    const h = setInterval(() => {
      const r = 1 - (Date.now() - t0.current) / SPT;
      setLeft(Math.max(0, r));
      if (r <= 0) answer(null);
    }, 50);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, fb]);

  useKeys((e) => {
    if (done || !cur) return;
    if (e.key === "ArrowLeft" || e.key === "1") answer(false);
    else if (e.key === "ArrowRight" || e.key === "2") answer(true);
  }, [answer, done, cur]);

  const info = (w: Word) => `${w.word}${isKana(w) ? "" : `（${w.reading}）`} = ${w.meaning[lang]}`;
  const uniqMiss = [...new Map(miss.map((w) => [w.id, w])).values()];
  const groups = groupsOf(all).map((g) => ({ from: String(g[0].no), to: String(g[g.length - 1].no) }));

  return (
    <section className="wrap screen">
      <BackBar
        onBack={() => go({ name: "home" })}
        right={<>Câu {Math.min(i + 1, qs.length)}/{qs.length} · {score} điểm{streak > 1 && <> · <span className="streak">chuỗi {streak}</span></>}</>}
      />
      <h2 className="title2">Đúng hay sai?</h2>
      <p className="mut" style={{ margin: "6px 0 0" }}>Mỗi câu có 6 giây. Nghĩa ghép với từ là đúng hay sai?</p>
      <div className="lbl">Nhóm từ</div>
      <PartPicker groups={groups} extra={[]} value={part} onChange={(x) => { setPart(x); setRound((r) => r + 1); }} total={all.length} />
      {!done && cur && (
        <div className="glass sbox">
          <div className="timer"><i style={{ width: `${left * 100}%` }} /></div>
          <span className="big">{cur.w.word}</span>
          <div className="seq">nghĩa là</div>
          <div className="smean">{cur.m}</div>
          <div className="sbtn">
            <button className="sF" onClick={() => answer(false)}>✗ Sai</button>
            <button className="sT" onClick={() => answer(true)}>✓ Đúng</button>
          </div>
          <div className="sfb" aria-live="polite">
            {fb && (
              <span style={{ color: fb.good ? "var(--ok)" : "var(--bad)" }}>
                {fb.good ? "Đúng rồi! " : fb.timeout ? "Hết giờ! " : "Chưa đúng. "}{info(cur.w)}
              </span>
            )}
          </div>
          <p className="keys">Phím ← hoặc 1: Sai · Phím → hoặc 2: Đúng</p>
        </div>
      )}
      {done && (
        <div className="glass mres">
          <h2 style={{ color: "var(--pink)" }}>{score} điểm</h2>
          <p className="vi">Chuỗi đúng dài nhất: {best} · Sai {miss.length}/{qs.length}</p>
          {uniqMiss.length > 0 && (
            <div className="wl">
              {uniqMiss.map((w) => (
                <div key={w.id} className="glass"><b>{w.word}</b><span>{isKana(w) ? "" : w.reading + " · "}{w.meaning[lang]}</span></div>
              ))}
            </div>
          )}
          <div className="row">
            <button className="go" style={{ margin: 0 }} autoFocus onClick={() => setRound((r) => r + 1)}>Chơi lại</button>
            <button className="sec" onClick={() => go({ name: "home" })}>Quay lại</button>
          </div>
        </div>
      )}
    </section>
  );
}
