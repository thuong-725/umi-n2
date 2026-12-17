import { Link } from "react-router-dom";
import type { Progress } from "../lib/storage";
import { isKana, type Word } from "../lib/types";
import { Speak } from "./ui";

export type WordStatus = "new" | "learning" | "known" | "weak";
export const STATUS_LABEL: Record<WordStatus, string> = { new: "Chưa học", learning: "Đang nhớ", known: "Đã thuộc", weak: "Hay sai" };

/** Trạng thái hiển thị của một từ (ưu tiên "Hay sai"). */
export function statusOf(id: string, p: Progress): WordStatus {
  if ((p.weak[id] ?? 0) > 0) return "weak";
  if (p.known[id] || (p.boxes[id]?.box ?? 0) >= 4) return "known";
  if (p.stats[id] || p.boxes[id]) return "learning";
  return "new";
}
/** Từ có thuộc nhóm lọc này không (các nhóm có thể chồng nhau). */
export function inStatus(id: string, p: Progress, s: WordStatus): boolean {
  if (s === "weak") return (p.weak[id] ?? 0) > 0;
  if (s === "known") return !!p.known[id] || (p.boxes[id]?.box ?? 0) >= 4;
  if (s === "new") return !p.known[id] && !p.stats[id] && !p.boxes[id];
  return !inStatus(id, p, "known") && !inStatus(id, p, "new");
}

/** Một dòng từ: bảng trên máy tính, thẻ gọn trên điện thoại. */
export function WordRow({ w, p, showNo = true, check }: { w: Word; p: Progress; showNo?: boolean; check?: React.ReactNode }) {
  const st = statusOf(w.id, p);
  return (
    <div className="wrow" role="listitem">
      {check}
      {showNo && <span className="wr-no">{w.no}</span>}
      <Link to={`/tu-vung/${w.id}`} className="wr-main">
        <span className="wr-w">{w.word}</span>
        <span className="wr-r">{isKana(w) ? "" : w.reading}</span>
        <span className="wr-h">{w.hanViet ?? ""}</span>
        <span className="wr-m">{w.meaning[p.settings.lang]}</span>
      </Link>
      <span className={"st st-" + st}>{STATUS_LABEL[st]}</span>
      <span><Speak text={w.reading} small label={`Nghe ${w.word}`} /></span>
    </div>
  );
}
