import { useNavigate } from "react-router-dom";
import { WORD_BY_ID } from "../data";
import { dueIds } from "../lib/leitner";
import { last7, streak, useProgress } from "../lib/progressStore";
import { dayKey } from "../lib/util";
import type { QuizState } from "../nav";

const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export function useDue() {
  const p = useProgress();
  return dueIds(p.boxes, dayKey()).filter((id) => WORD_BY_ID.has(id));
}

export function WeekChart() {
  const p = useProgress();
  const week = last7(p, dayKey());
  const max = Math.max(5, ...week.map((d) => d.count));
  return (
    <div className="chart" role="img" aria-label={"Số từ đã ôn 7 ngày qua: " + week.map((d) => d.count).join(", ")}>
      {week.map((d, i) => {
        const [y, m, dd] = d.day.split("-").map(Number);
        return (
          <div key={d.day} className={i === 6 ? "td" : ""} title={`${d.day}: ${d.count} từ`}>
            <span>{d.count || ""}</span>
            <i style={{ height: `${(d.count / max) * 40}px` }} />
            <span>{DOW[new Date(y, m - 1, dd).getDay()]}</span>
          </div>
        );
      })}
    </div>
  );
}

export function TodayCard() {
  const nav = useNavigate();
  const due = useDue();
  const s = streak(useProgress(), dayKey());
  const st: QuizState = { lessons: [], mode: "mix", ids: due, title: "Ôn tập hôm nay" };
  return (
    <section className="glass today" aria-label="Hôm nay">
      <div>
        <h2>Hôm nay cần ôn: <span className="n">{due.length}</span> từ</h2>
        <div className="streak-row">
          <span className="flame">🔥 {s} ngày liên tiếp</span>
        </div>
      </div>
      <button className="go" style={{ margin: 0 }} disabled={!due.length} onClick={() => nav("/lam-bai", { state: st })}>
        {due.length ? "Ôn ngay" : "Đã ôn xong 🎉"}
      </button>
    </section>
  );
}
