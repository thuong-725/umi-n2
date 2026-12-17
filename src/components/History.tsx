import { MAX_BOX, INTERVALS } from "../lib/leitner";
import type { Progress } from "../lib/storage";
import { dayKey } from "../lib/util";

const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const fmtDay = (k: string) => {
  const [y, m, d] = k.split("-");
  return `${Number(d)}/${Number(m)}/${y}`;
};

/** Lịch sử đúng/sai và hộp Leitner của một từ / mẫu. */
export function ItemHistory({ id, p, leitner = true }: { id: string; p: Progress; leitner?: boolean }) {
  const s = p.stats[id];
  const card = p.boxes[id];
  const total = s ? s.c + s.w : 0;
  const today = dayKey();
  return (
    <section className="glass card hist">
      <h2>Lịch sử của bạn</h2>
      {!s ? (
        <p className="mut">Bạn chưa làm câu hỏi nào với mục này.</p>
      ) : (
        <div className="hist-g">
          <div><b className="ok-t">{s.c}</b><span>lần đúng</span></div>
          <div><b className="no-t">{s.w}</b><span>lần sai</span></div>
          <div><b>{Math.round((s.c / total) * 100)}%</b><span>tỉ lệ đúng</span></div>
          <div><b className="sm-b">{fmt(s.last)}</b><span>lần gần nhất</span></div>
        </div>
      )}
      {(p.weak[id] ?? 0) > 0 && <p className="weak-n">⚠️ Điểm “hay sai”: {p.weak[id]} (giảm khi trả lời đúng)</p>}
      {leitner && (
        <>
          <h3>Hộp ôn tập (Leitner)</h3>
          <div className="boxes" role="img" aria-label={card ? `Đang ở hộp ${card.box} trên ${MAX_BOX}` : "Chưa vào lịch ôn"}>
            {INTERVALS.map((d, i) => (
              <div key={i} className={"bx" + (card && card.box === i + 1 ? " cur" : card && card.box > i + 1 ? " past" : "")}>
                <b>{i + 1}</b>
                <small>{d} ngày</small>
              </div>
            ))}
          </div>
          <p className="mut sm">
            {!card ? "Chưa vào lịch ôn. Trả lời một câu hỏi về từ này để bắt đầu." : card.due <= today ? "Đến hạn ôn hôm nay." : `Ôn lại vào ${fmtDay(card.due)}.`}
          </p>
        </>
      )}
    </section>
  );
}
