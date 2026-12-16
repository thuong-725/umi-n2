export function shuffle<T>(a: readonly T[], rnd: () => number = Math.random): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Ngày theo giờ máy, dạng YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

/** Chia mảng thành các nhóm khoảng `target` phần tử, kích thước đều nhau. */
export function chunkEven<T>(a: readonly T[], target = 15): T[][] {
  if (!a.length) return [];
  const n = Math.max(1, Math.round(a.length / target));
  const size = Math.ceil(a.length / n);
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += size) out.push(a.slice(i, i + size));
  return out;
}
