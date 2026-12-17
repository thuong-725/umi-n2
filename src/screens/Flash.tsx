import { useEffect, useMemo, useState, type ReactNode } from "react";
import { LESSONS, lessonGrammar, lessonWords } from "../data";
import { filterPart, groupsOf } from "../lib/pool";
import { speak } from "../lib/speech";
import { getProgress, recordAnswer, setKnown, useProgress } from "../lib/progressStore";
import type { GrammarPoint, Word } from "../lib/types";
import { shuffle } from "../lib/util";
import { BackBar, Chips, PartPicker, Speak, WordDetail, useKeys, type Part } from "../components/ui";
import { GrammarDetail } from "../components/grammar";
import type { Go } from "../nav";

type Item = { id: string; w?: Word; g?: GrammarPoint };

export function Flash({ lessons, go }: { lessons: number[]; go: Go }) {
  const p = useProgress();
  const lesson = LESSONS.find((l) => l.id === lessons[0])!;
  const isG = lesson.kind === "grammar";
  const all: Item[] = useMemo(
    () => (isG ? lessonGrammar(lesson).map((g) => ({ id: g.id, g })) : lessonWords(lesson).map((w) => ({ id: w.id, w }))),
    [lesson, isG],
  );
  const unk = all.filter((x) => !p.known[x.id]).length;
  const [part, setPart] = useState<Part>(() => (all.some((x) => !getProgress().known[x.id]) ? "unk" : "all"));
  const [side, setSide] = useState<"jp" | "mean">("jp");
  const [deck, setDeck] = useState<Item[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    setDeck(shuffle(filterPart(all, part, getProgress())));
    setFlipped(false);
  }, [part, round, all]);

  const cur = deck[0];
  const flip = () => {
    if (!cur || flipped) return;
    setFlipped(true);
    if (p.settings.autoRead) speak(cur.w ? cur.w.reading : cur.g!.examples[0].ja);
  };
  const rate = (ok: boolean) => {
    if (!cur || !flipped) return;
    setKnown(cur.id, ok);
    recordAnswer(cur.id, ok, { leitner: !isG });
    const rest = deck.slice(1);
    if (!ok) rest.splice(Math.min(3, rest.length), 0, cur);
    setFlipped(false);
    setDeck(rest);
  };
  useKeys((e) => {
    if (!cur) return;
    if (e.key === " ") { e.preventDefault(); flip(); }
    else if (e.key === "1") rate(false);
    else if (e.key === "2") rate(true);
  }, [cur, flipped, deck]);

  const knownN = all.filter((x) => p.known[x.id]).length;
  const groups = groupsOf(all).map((g) => ({ from: label(g[0]), to: label(g[g.length - 1]) }));

  let front: ReactNode = null, back: ReactNode = null;
  if (cur?.w) {
    const w = cur.w;
    front = side === "jp" ? (
      <>
        <span className="big">{w.word}</span>
        <Speak text={w.reading} label={`Nghe ${w.word}`} />
        <span className="tap">Nhớ nghĩa và cách đọc chưa? Chạm để lật</span>
      </>
    ) : (
      <>
        <span className="smean">{w.meaning[p.settings.lang]}</span>
        <span className="tap">Từ tiếng Nhật là gì? Chạm để lật</span>
      </>
    );
    back = <WordDetail w={w} open={false} />;
  } else if (cur?.g) {
    const g = cur.g;
    front = side === "jp" ? (
      <>
        <span className="gpat">{g.pattern}</span>
        <span className="tap">Nhớ nghĩa và cách nối chưa? Chạm để lật</span>
      </>
    ) : (
      <>
        <span className="smean">{g.meaning[p.settings.lang]}</span>
        <span className="tap">Mẫu ngữ pháp nào? Chạm để lật</span>
      </>
    );
    back = <GrammarDetail g={g} open={false} examples={2} />;
  }

  return (
    <section className="wrap screen">
      <BackBar onBack={() => go({ name: "home" })} right={`Đã thuộc ${knownN}/${all.length}`} />
      <h2 className="title2">{isG ? "Thẻ mẫu ngữ pháp" : "Flashcard"} · {lesson.title}</h2>
      <div className="lbl">Bộ thẻ</div>
      <PartPicker groups={groups} extra={unk ? [["unk", `Chưa thuộc (${unk})`]] : []} value={part} onChange={(x) => { setPart(x); setRound((r) => r + 1); }} total={all.length} />
      <div className="lbl">Mặt trước</div>
      <Chips items={[["jp", isG ? "Mẫu câu" : "Tiếng Nhật"], ["mean", "Nghĩa"]]} value={side} onChange={setSide} />
      {cur ? (
        <div>
          <div className="fwrap">
            <div className={"fcard" + (flipped ? " flip" : "")} onClick={flip} key={cur.id + round}>
              <div className="face glass">{front}</div>
              <div className="face b glass" aria-hidden={!flipped}>{flipped && back}</div>
            </div>
          </div>
          {!flipped ? (
            <button className="flipb" onClick={flip}>Lật thẻ</button>
          ) : (
            <div className="frate">
              <button className="rate no" onClick={() => rate(false)}>Chưa nhớ</button>
              <button className="rate yes" onClick={() => rate(true)}>Nhớ rồi</button>
            </div>
          )}
          <div className="fstat"><span>Còn {deck.length} thẻ trong lượt này</span><span>Space: lật · 1: chưa nhớ · 2: nhớ rồi</span></div>
        </div>
      ) : (
        <div className="glass res" style={{ marginTop: 16 }}>
          <div className="pct">{knownN}/{all.length}</div>
          <div>
            <h2>Hết bộ thẻ rồi!</h2>
            <p className="vi">Bạn đã thuộc {knownN} trên {all.length} {isG ? "mẫu" : "từ"} của bài. Thử chơi Ghép cặp {isG ? "hoặc Sắp xếp câu ★" : "hoặc Đúng hay sai"} để nhớ chắc hơn.</p>
            <div className="row">
              <button className="go" style={{ margin: 0 }} onClick={() => { setPart(all.some((x) => !getProgress().known[x.id]) ? "unk" : "all"); setRound((r) => r + 1); }}>Lật lại bộ thẻ</button>
              <button className="sec" onClick={() => go({ name: "home" })}>Quay lại</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function label(x: Item) {
  return x.w ? String(x.w.no) : String(Number(x.g!.id.slice(1)));
}
