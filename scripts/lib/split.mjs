/**
 * Chia danh sách từ (đã theo thứ tự sách) thành các bài 80–100 từ.
 * - Ưu tiên chia đều; nếu có hàm `boundary(i)` thì dời chỗ cắt (±8) tới chỗ chuyển nhóm nghĩa / loại từ.
 * - Phần dư không đủ 80 từ được giữ lại (pending) để gộp với lần gửi từ sau,
 *   trừ khi `final: true` (khi đó phần dư thành một bài ngắn).
 * Trả về { lessons: T[][], pending: T[] }.
 */
export const MIN = 80;
export const MAX = 100;

/** Số từ của mỗi bài (chưa tính chỗ cắt ưu tiên). */
export function planSizes(n, min = MIN, max = MAX) {
  if (n < min) return { sizes: [], pending: n };
  // nhắm khoảng 92 từ/bài để còn chỗ dời điểm cắt về ranh giới loại từ / nhóm nghĩa
  const target = Math.round(min + (max - min) * 0.6);
  let k = Math.ceil(n / target);
  if (min * k > n) k = Math.ceil(n / max);
  if (min * k <= n) {
    const base = Math.floor(n / k), extra = n % k;
    return { sizes: Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0)), pending: 0 };
  }
  k = Math.floor(n / min);
  return { sizes: Array(k).fill(max), pending: n - k * max };
}

export function splitLessons(items, { min = MIN, max = MAX, boundary, final = false } = {}) {
  const { sizes, pending } = planSizes(items.length, min, max);
  const placed = items.length - pending;
  const lessons = [];
  let start = 0;
  for (let i = 0; i < sizes.length; i++) {
    const left = sizes.length - i;
    const remaining = placed - start;
    let cut = start + (i === sizes.length - 1 ? remaining : Math.round(remaining / left));
    if (boundary && i < sizes.length - 1) {
      let best = null;
      for (let d = 0; d <= 8 && best === null; d++) {
        for (const c of [cut - d, cut + d]) {
          const size = c - start, rest = placed - c, restN = left - 1;
          if (size < min || size > max || rest < min * restN || rest > max * restN) continue;
          if (boundary(c)) { best = c; break; }
        }
      }
      if (best !== null) cut = best;
    }
    lessons.push(items.slice(start, cut));
    start = cut;
  }
  let rest = items.slice(placed);
  if (final && rest.length) {
    lessons.push(rest);
    rest = [];
  }
  return { lessons, pending: rest };
}
