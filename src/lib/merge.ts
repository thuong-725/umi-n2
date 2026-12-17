import type { Card } from "./leitner";
import type { Progress } from "./storage";

const higherBox = (a?: Card, b?: Card): Card | undefined => {
  if (!a) return b;
  if (!b) return a;
  if (a.box !== b.box) return a.box > b.box ? a : b;
  return a.due >= b.due ? a : b;
};

/**
 * Gộp tiến độ khách (trên máy) vào tài khoản khi đăng nhập lần đầu.
 * - Hộp Leitner: lấy hộp cao hơn.
 * - Số lần đúng/sai: cộng dồn; điểm yếu: lấy lớn hơn.
 * - Đã thuộc / bài đã xong: hợp lại (bên nào có là có).
 * - Nhật ký ngày học: cộng số từ theo ngày. Lịch sử luyện tập: nối, bỏ trùng.
 * - Cài đặt: giữ của tài khoản.
 */
export function mergeProgress(account: Progress, guest: Progress): Progress {
  const boxes = { ...account.boxes };
  for (const [id, c] of Object.entries(guest.boxes)) boxes[id] = higherBox(boxes[id], c)!;

  const stats = { ...account.stats };
  for (const [id, s] of Object.entries(guest.stats)) {
    const a = stats[id];
    stats[id] = a ? { c: a.c + s.c, w: a.w + s.w, last: a.last > s.last ? a.last : s.last } : s;
  }

  const weak = { ...account.weak };
  for (const [id, v] of Object.entries(guest.weak)) weak[id] = Math.max(weak[id] ?? 0, v);

  const done = { ...account.done };
  const doneAt = { ...account.doneAt };
  for (const [id, v] of Object.entries(guest.done)) {
    if (v) {
      done[id] = true;
      const g = guest.doneAt[id];
      if (g && (!doneAt[id] || g < doneAt[id])) doneAt[id] = g;
    } else if (!(id in done)) done[id] = false;
  }

  const days = { ...account.days };
  for (const [d, n] of Object.entries(guest.days)) days[d] = (days[d] ?? 0) + n;

  const seen = new Set(account.sessions.map((s) => s.id));
  const sessions = [...account.sessions, ...guest.sessions.filter((s) => !seen.has(s.id))]
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt))
    .slice(-200);

  return {
    ...account,
    boxes,
    stats,
    weak,
    known: { ...guest.known, ...account.known },
    done,
    doneAt,
    days,
    sessions,
    recent: account.recent ?? guest.recent,
  };
}
