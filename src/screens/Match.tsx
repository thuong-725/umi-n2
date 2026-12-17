import { useEffect, useMemo, useRef, useState } from "react";
import { LESSONS, lessonGrammar, lessonWords } from "../data";
import { filterPart, groupsOf } from "../lib/pool";
import { getProgress, recordAnswer, useProgress } from "../lib/progressStore";
import { shuffle } from "../lib/util";
import { BackBar, PartPicker, type Part } from "../components/ui";
import type { Go } from "../nav";

type Pair = { id: string; left: string; right: string; no: number };

export function Match({ lessons, go }: { lessons: number[]; go: Go }) {
  const p = useProgress();
  const lang = p.settings.lang;
  const lesson = LESSONS.find((l) => l.id === lessons[0])!;
  const isG = lesson.kind === "grammar";
  const all: Pair[] = useMemo(
    () =>
      isG
        ? lessonGrammar(lesson).map((g) => ({ id: g.id, left: g.pattern, right: g.meaning[lang], no: Number(g.id.slice(1)) }))
        : lessonWords(lesson).map((w) => ({ id: w.id, left: w.word, right: w.meaning[lang], no: w.no })),
    [lesson, isG, lang],
  );
  const [part, setPart] = useState<Part>("all");
  const [round, setRound] = useState(1);
  const [L, setL] = useState<Pair[]>([]);
  const [R, setR] = useState<Pair[]>([]);
  const [sel, setSel] = useState<{ id: string; side: "L" | "R" } | null>(null);
  const [ok, setOk] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState<string[]>([]);
  const [miss, setMiss] = useState(0);
  const missed = useRef(new Set<string>());
  const [t0, setT0] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [end, setEnd] = useState<number | null>(null);

  useEffect(() => {
    const pick: Pair[] = [], seen = new Set<string>();
    for (const x of shuffle(filterPart(all, part, getProgress()))) {
      if (seen.has(x.right)) continue;
      seen.add(x.right);
      pick.push(x);
      if (pick.length === 6) break;
    }
    setL(shuffle(pick));
    setR(shuffle(pick));
    setOk(new Set());
    setSel(null);
    setMiss(0);
    missed.current = new Set();
    setT0(Date.now());
    setEnd(null);
  }, [round, part, all]);

  useEffect(() => {
    if (end) return;
    const h = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(h);
  }, [end]);

  const click = (id: string, side: "L" | "R") => {
    if (ok.has(id) || end) return;
    if (!sel || sel.side === side) return setSel({ id, side });
    if (sel.id === id) {
      const n = new Set(ok).add(id);
      setOk(n);
      recordAnswer(id, !missed.current.has(id), { leitner: !isG });
      setSel(null);
      if (n.size === L.length) setEnd(Date.now());
    } else {
      const leftId = side === "L" ? id : sel.id;
      missed.current.add(leftId);
      recordAnswer(leftId, false, { leitner: !isG });
      setMiss((m) => m + 1);
      const keys = [sel.side + sel.id, side + id];
      setBad(keys);
      setTimeout(() => setBad([]), 400);
      setSel(null);
    }
  };

  const tile = (x: Pair, side: "L" | "R") => {
    const cls = ["tile", side === "L" ? "jp" : "", sel?.id === x.id && sel.side === side ? "sel" : "", ok.has(x.id) ? "ok" : "", bad.includes(side + x.id) ? "bad" : ""];
    return (
      <button key={x.id} className={cls.join(" ")} disabled={ok.has(x.id)} onClick={() => click(x.id, side)}>
        {side === "L" ? x.left : x.right}
      </button>
    );
  };

  const secs = (((end ?? now) - t0) / 1000);
  const groups = groupsOf(all).map((g) => ({ from: String(g[0].no), to: String(g[g.length - 1].no) }));
  return (
    <section className="wrap screen">
      <BackBar onBack={() => go({ name: "home" })} right={`Ván ${round} · ${secs.toFixed(0)} giây · Sai ${miss}`} />
      <h2 className="title2">{isG ? "Ghép mẫu – nghĩa" : "Ghép cặp"}</h2>
      <p className="mut" style={{ margin: "6px 0 0" }}>
        Bấm một {isG ? "mẫu" : "từ"} bên trái rồi bấm nghĩa đúng bên phải. Ghép càng nhanh càng tốt.
      </p>
      <div className="lbl">Nhóm</div>
      <PartPicker groups={groups} extra={[]} value={part} onChange={(x) => { setPart(x); setRound((r) => r + 1); }} total={all.length} />
      <div className="mgrid">
        <div className="mcol">{L.map((x) => tile(x, "L"))}</div>
        <div className="mcol">{R.map((x) => tile(x, "R"))}</div>
      </div>
      {end && (
        <div className="glass mres">
          <h2 style={{ color: "var(--pink)" }}>Xong ván {round}!</h2>
          <p className="vi">{secs.toFixed(1)} giây · sai {miss} lần{miss === 0 ? " · Hoàn hảo!" : ""}</p>
          <div className="row">
            <button className="go" style={{ margin: 0 }} autoFocus onClick={() => setRound((r) => r + 1)}>Ván tiếp theo</button>
          </div>
        </div>
      )}
    </section>
  );
}
