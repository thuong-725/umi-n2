import { useSyncExternalStore } from "react";
import { review } from "./leitner";
import { emptyProgress, loadProgress, saveProgress, type Progress, type Session, type Settings } from "./storage";
import { addDays, dayKey } from "./util";
import type { Lesson } from "./types";

/**
 * progressStore: nơi duy nhất các component đọc/ghi tiến độ.
 * Trạng thái nằm trong bộ nhớ (giao diện cập nhật ngay), còn việc lưu do "backend" đảm nhận:
 *  - LocalStore: khách, lưu localStorage.
 *  - SupabaseStore (lib/sync.ts): đã đăng nhập, lưu bản sao trên máy + gom thay đổi gửi lên Supabase.
 */

/** Những gì vừa đổi, để backend từ xa chỉ gửi phần cần thiết. */
export type Change = {
  items?: string[];
  lessons?: string[];
  settings?: boolean;
  days?: string[];
  sessions?: string[];
  all?: boolean;
};

export interface Backend {
  readonly kind: "local" | "remote";
  save(p: Progress, change: Change): void;
  reset?(): Promise<void>;
}

export class LocalStore implements Backend {
  readonly kind = "local" as const;
  load() {
    return loadProgress();
  }
  save(p: Progress) {
    saveProgress(p);
  }
}

let backend: Backend = new LocalStore();
let state: Progress = (backend as LocalStore).load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function set(next: Progress, change: Change) {
  state = next;
  backend.save(state, change);
  emit();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Đổi nơi lưu (khi đăng nhập/đăng xuất) và nạp tiến độ tương ứng. */
export function useBackend(b: Backend, p: Progress) {
  backend = b;
  state = p;
  emit();
}
export const getBackend = () => backend;

/** Thay toàn bộ tiến độ (khi tải từ Supabase hoặc gộp dữ liệu khách). */
export function replaceProgress(p: Progress, change: Change = { all: true }, persist = true) {
  state = p;
  if (persist) backend.save(state, change);
  emit();
}

export const useProgress = () => useSyncExternalStore(subscribe, () => state);
export const getProgress = () => state;

export const isDone = (l: Lesson, p: Progress = state) => p.done[l.id] ?? l.defaultDone;

export function setDone(id: number, done: boolean) {
  const doneAt = { ...state.doneAt };
  if (done) doneAt[id] = new Date().toISOString();
  else delete doneAt[id];
  set({ ...state, done: { ...state.done, [id]: done }, doneAt }, { lessons: [String(id)] });
}

export function setRecent(id: number) {
  if (state.recent !== id) set({ ...state, recent: id }, {});
}

export function setSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } }, { settings: true });
}

export function setKnown(id: string, known: boolean) {
  const k = { ...state.known };
  if (known) k[id] = 1;
  else delete k[id];
  set({ ...state, known: k }, { items: [id] });
}

/** Áp một lần trả lời lên tiến độ (hàm thuần, dùng cho test). */
export function applyAnswer(p: Progress, id: string, correct: boolean, today: string, now: string, leitner = true): Progress {
  const weak = { ...p.weak };
  if (correct) {
    if (weak[id]) {
      weak[id]--;
      if (weak[id] <= 0) delete weak[id];
    }
  } else weak[id] = (weak[id] || 0) + 1;

  const boxes = leitner ? { ...p.boxes, [id]: review(p.boxes[id], correct, today) } : p.boxes;

  const s = p.stats[id] ?? { c: 0, w: 0, last: now };
  const stats = { ...p.stats, [id]: { c: s.c + (correct ? 1 : 0), w: s.w + (correct ? 0 : 1), last: now } };

  // mỗi từ chỉ đếm một lần mỗi ngày
  const t = p.today.day === today ? p.today : { day: today, ids: [] };
  let days = p.days;
  let todayIds = t.ids;
  if (!t.ids.includes(id)) {
    todayIds = [...t.ids, id];
    days = { ...p.days, [today]: (p.days[today] ?? 0) + 1 };
    // chỉ giữ 400 ngày gần nhất
    const cutoff = addDays(today, -400);
    for (const k of Object.keys(days)) if (k < cutoff) delete days[k];
  }
  return { ...p, weak, boxes, stats, days, today: { day: today, ids: todayIds } };
}

/**
 * Ghi nhận một lần trả lời ở bất kỳ hoạt động nào:
 * cập nhật điểm "yếu", hộp Leitner, lịch sử đúng/sai và nhật ký ngày học.
 */
export function recordAnswer(id: string, correct: boolean, opts: { leitner?: boolean } = {}) {
  const today = dayKey();
  set(applyAnswer(state, id, correct, today, new Date().toISOString(), opts.leitner !== false), { items: [id], days: [today] });
}

/** Lưu một lần luyện tập vào lịch sử (giữ 200 lần gần nhất). */
export function addSession(s: Session) {
  set({ ...state, sessions: [...state.sessions, s].slice(-200) }, { sessions: [s.id] });
}

/** Xoá toàn bộ tiến độ, giữ cài đặt. */
export async function resetProgress() {
  await backend.reset?.();
  set({ ...emptyProgress(), settings: state.settings }, { all: true });
}

/** Số ngày học liên tiếp, tính đến hôm nay (hoặc hôm qua nếu hôm nay chưa học). */
export function streak(p: Progress = state, today = dayKey()): number {
  let d = p.days[today] ? today : addDays(today, -1);
  let n = 0;
  while (p.days[d]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function last7(p: Progress = state, today = dayKey()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { day: d, count: p.days[d] ?? 0 };
  });
}

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
