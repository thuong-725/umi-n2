import { useSyncExternalStore } from "react";
import { review } from "./leitner";
import { loadProgress, saveProgress, type Progress, type Settings } from "./storage";
import { addDays, dayKey } from "./util";
import type { Lesson } from "./types";

/** Kho tiến độ toàn cục: một object bất biến, lưu xuống localStorage sau mỗi thay đổi. */
let state: Progress = loadProgress();
const listeners = new Set<() => void>();

function set(next: Progress) {
  state = next;
  saveProgress(state);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useProgress = () => useSyncExternalStore(subscribe, () => state);
export const getProgress = () => state;

export const isDone = (l: Lesson, p: Progress = state) => p.done[l.id] ?? l.defaultDone;

export function setDone(id: number, done: boolean) {
  set({ ...state, done: { ...state.done, [id]: done } });
}

export function setRecent(id: number) {
  if (state.recent !== id) set({ ...state, recent: id });
}

export function setSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function setKnown(id: string, known: boolean) {
  const k = { ...state.known };
  if (known) k[id] = 1;
  else delete k[id];
  set({ ...state, known: k });
}

/**
 * Ghi nhận một lần trả lời ở bất kỳ hoạt động nào:
 * cập nhật điểm "yếu", hộp Leitner và nhật ký ngày học.
 */
export function recordAnswer(id: string, correct: boolean, opts: { leitner?: boolean } = {}) {
  const today = dayKey();
  const weak = { ...state.weak };
  if (correct) {
    if (weak[id]) {
      weak[id]--;
      if (weak[id] <= 0) delete weak[id];
    }
  } else weak[id] = (weak[id] || 0) + 1;

  const boxes = opts.leitner === false ? state.boxes : { ...state.boxes, [id]: review(state.boxes[id], correct, today) };

  const days = { ...state.days };
  const list = days[today] ?? [];
  if (!list.includes(id)) days[today] = [...list, id];
  // chỉ giữ 60 ngày gần nhất
  const cutoff = addDays(today, -60);
  for (const k of Object.keys(days)) if (k < cutoff) delete days[k];

  set({ ...state, weak, boxes, days });
}

/** Số ngày học liên tiếp, tính đến hôm nay (hoặc hôm qua nếu hôm nay chưa học). */
export function streak(p: Progress = state, today = dayKey()): number {
  let d = p.days[today]?.length ? today : addDays(today, -1);
  let n = 0;
  while (p.days[d]?.length) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function last7(p: Progress = state, today = dayKey()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { day: d, count: p.days[d]?.length ?? 0 };
  });
}
