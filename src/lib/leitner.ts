import { addDays } from "./util";

/** Khoảng cách ôn (ngày) cho hộp 1..5. */
export const INTERVALS = [1, 2, 4, 7, 15] as const;
export const MAX_BOX = INTERVALS.length;

export type Card = { box: number; due: string };
export type Boxes = Record<string, Card>;

/**
 * Cập nhật hộp Leitner sau một lần trả lời.
 * - Sai: về hộp 1, hạn ôn ngày mai.
 * - Đúng: lên một hộp, nhưng chỉ khi từ mới vào hệ thống hoặc đã đến hạn.
 *   (Trả lời đúng nhiều lần trong cùng một ngày không đẩy từ lên liền nhiều hộp.)
 */
export function review(card: Card | undefined, correct: boolean, today: string): Card {
  if (!correct) return { box: 1, due: addDays(today, INTERVALS[0]) };
  if (card && card.due > today) return card;
  const box = card ? Math.min(card.box + 1, MAX_BOX) : 1;
  return { box, due: addDays(today, INTERVALS[box - 1]) };
}

export const isDue = (c: Card | undefined, today: string) => !!c && c.due <= today;

export function dueIds(boxes: Boxes, today: string): string[] {
  return Object.keys(boxes).filter((id) => isDue(boxes[id], today));
}
