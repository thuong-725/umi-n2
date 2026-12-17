import { GRAMMAR_BY_ID } from "../data";
import { useProgress } from "../lib/progressStore";
import type { GrammarPoint } from "../lib/types";
import { Example, TriMeaning } from "./ui";

/** Mẫu ngữ pháp bỏ dấu 〜 để hiển thị trong đáp án. */
export const bare = (p: string) => p.replace(/^〜/, "");

export function GrammarDetail({ g, open = true, examples = 3 }: { g: GrammarPoint; open?: boolean; examples?: number }) {
  const { settings } = useProgress();
  const sim = (g.similar ?? []).map((id) => GRAMMAR_BY_ID.get(id)).filter(Boolean) as GrammarPoint[];
  return (
    <>
      <div className="gpat">{g.pattern}</div>
      <div className="gcon">{g.connection}</div>
      <div className="mean" style={{ textAlign: "left" }}>{g.meaning[settings.lang]}</div>
      {g.nuance && <div className="gnu">💡 {g.nuance}</div>}
      {g.examples.slice(0, examples).map((e, i) => (
        <div className="gex" key={i}>
          <div className="ja"><Example ja={e.ja} blank={e.blank} /></div>
          <p className="vi">{e[settings.lang]}</p>
        </div>
      ))}
      <TriMeaning m={g.meaning} open={open} />
      {sim.length > 0 && (
        <p className="vi" style={{ marginTop: 8 }}>
          Dễ nhầm với: {sim.map((s) => `${s.pattern} (${s.meaning[settings.lang]})`).join(" · ")}
        </p>
      )}
    </>
  );
}
