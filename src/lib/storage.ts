import type { Boxes } from "./leitner";
import type { Lang } from "./types";

export const STORAGE_KEY = "n2-progress";
export const CURRENT_VERSION = 3;

export type Effect = "sakura" | "ocean" | "snow" | "glitter" | "snowGlitter" | "off";
/** Bảng màu: hồng hoa anh đào hoặc xanh biển. */
export type Skin = "sakura" | "ocean";

export type Settings = {
  lang: Lang;
  rate: 0.7 | 0.85 | 1;
  autoRead: boolean;
  theme: "auto" | "light" | "dark";
  /** hiệu ứng nền */
  effect: Effect;
  skin: Skin;
};

/** Lịch sử đúng/sai của một từ hoặc mẫu ngữ pháp. */
export type ItemStat = { c: number; w: number; last: string };

/** Một lần luyện tập (trắc nghiệm, ngữ pháp, thi thử). */
export type Session = {
  id: string;
  mode: string;
  title: string;
  lessonIds: number[];
  total: number;
  correct: number;
  startedAt: string;
  finishedAt: string;
  wrongIds: string[];
  /** điểm theo dạng câu: { mean: { c: 3, t: 5 } } */
  byType?: Record<string, { c: number; t: number }>;
};

export type Progress = {
  version: typeof CURRENT_VERSION;
  /** điểm "yếu" theo id: sai +1, đúng −1 */
  weak: Record<string, number>;
  /** thẻ đã thuộc (flashcard) */
  known: Record<string, 1>;
  /** bài đã học xong (ghi đè defaultDone) */
  done: Record<string, boolean>;
  /** thời điểm đánh dấu xong */
  doneAt: Record<string, string>;
  /** hộp Leitner */
  boxes: Boxes;
  /** số từ đã ôn theo ngày (YYYY-MM-DD) */
  days: Record<string, number>;
  /** các id đã tính trong ngày hôm nay, để một từ chỉ được đếm một lần mỗi ngày */
  today: { day: string; ids: string[] };
  /** số lần đúng/sai theo id */
  stats: Record<string, ItemStat>;
  /** lịch sử luyện tập, mới nhất ở cuối */
  sessions: Session[];
  settings: Settings;
  /** bài mở gần nhất (thẻ "Tiếp tục học") */
  recent?: number;
};

export const DEFAULT_SETTINGS: Settings = { lang: "vi", rate: 0.85, autoRead: false, theme: "auto", effect: "sakura", skin: "sakura" };

export const emptyProgress = (): Progress => ({
  version: CURRENT_VERSION,
  weak: {},
  known: {},
  done: {},
  doneAt: {},
  boxes: {},
  days: {},
  today: { day: "", ids: [] },
  stats: {},
  sessions: [],
  settings: { ...DEFAULT_SETTINGS },
});

type AnyObj = Record<string, unknown>;
const obj = (v: unknown): AnyObj => (v && typeof v === "object" && !Array.isArray(v) ? (v as AnyObj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Bản mẫu HTML dùng chỉ số mảng (0 = từ số 11). */
const legacyId = (k: string) => `w${String(Number(k) + 11).padStart(4, "0")}`;
const remap = <T>(o: AnyObj, f: (v: unknown) => T | undefined): Record<string, T> => {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(o)) {
    const nv = f(v);
    if (nv !== undefined && /^\d+$/.test(k)) out[legacyId(k)] = nv;
  }
  return out;
};

/**
 * Chuyển dữ liệu cũ lên phiên bản hiện tại. Mỗi bước chỉ nâng một phiên bản.
 * v1 = dữ liệu của bản mẫu HTML: { version:1, weak, known, done } với key là chỉ số mảng.
 * v2 = thêm Leitner, nhật ký ngày học (danh sách id theo ngày), cài đặt; key là id "w0011".
 * v3 = nhật ký ngày học thành số đếm, thêm lịch sử đúng/sai, lịch sử luyện tập, ngày xong bài.
 */
const MIGRATIONS: Record<number, (d: AnyObj) => AnyObj> = {
  1: (d) => ({
    version: 2,
    weak: remap(obj(d.weak), (v) => (typeof v === "number" && v > 0 ? v : undefined)),
    known: remap(obj(d.known), (v) => (v ? (1 as const) : undefined)),
    done: Object.fromEntries(Object.entries(obj(d.done)).filter(([, v]) => typeof v === "boolean")),
    boxes: {},
    days: {},
    settings: { ...DEFAULT_SETTINGS },
  }),
  2: (d) => {
    const days: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj(d.days))) days[k] = arr(v).length;
    return { ...d, version: 3, days, today: { day: "", ids: [] }, stats: {}, sessions: [], doneAt: {} };
  },
};

export function migrate(raw: unknown): Progress {
  let d = obj(raw);
  let v = typeof d.version === "number" ? d.version : 1;
  while (v < CURRENT_VERSION && MIGRATIONS[v]) {
    d = MIGRATIONS[v](d);
    v = d.version as number;
  }
  if (v !== CURRENT_VERSION) return emptyProgress();
  // vá các trường thiếu để không bao giờ crash vì dữ liệu hỏng một phần
  const base = emptyProgress();
  const t = obj(d.today);
  return {
    ...base,
    weak: obj(d.weak) as Progress["weak"],
    known: obj(d.known) as Progress["known"],
    done: obj(d.done) as Progress["done"],
    doneAt: obj(d.doneAt) as Progress["doneAt"],
    boxes: obj(d.boxes) as Progress["boxes"],
    days: obj(d.days) as Progress["days"],
    today: { day: typeof t.day === "string" ? t.day : "", ids: arr(t.ids).filter((x): x is string => typeof x === "string") },
    stats: obj(d.stats) as Progress["stats"],
    sessions: arr(d.sessions) as Session[],
    settings: { ...base.settings, ...(obj(d.settings) as Partial<Settings>) },
    ...(typeof d.recent === "number" ? { recent: d.recent } : {}),
  };
}

export type KV = Pick<Storage, "getItem" | "setItem"> & Partial<Pick<Storage, "removeItem">>;
export const ls = (): KV | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export function loadProgress(store: KV | null = ls(), key = STORAGE_KEY): Progress {
  try {
    const s = store?.getItem(key);
    if (s) return migrate(JSON.parse(s));
    if (key !== STORAGE_KEY) return emptyProgress();
    // dữ liệu từ bản mẫu HTML (nếu chạy cùng tên miền)
    const parse = (k: string) => {
      const x = store?.getItem(k);
      return x ? JSON.parse(x) : undefined;
    };
    const weak = parse("vocab-weak"), known = parse("vocab-known"), done = parse("vocab-done");
    if (weak || known || done) return migrate({ version: 1, weak, known, done });
  } catch {
    /* dữ liệu hỏng: bắt đầu lại */
  }
  return emptyProgress();
}

export function saveProgress(p: Progress, store: KV | null = ls(), key = STORAGE_KEY): void {
  try {
    store?.setItem(key, JSON.stringify(p));
  } catch {
    /* hết dung lượng hoặc chế độ riêng tư */
  }
}

/** Có tiến độ học thật (không tính cài đặt) hay không. */
export const hasProgress = (p: Progress) =>
  Object.keys(p.stats).length > 0 ||
  Object.keys(p.boxes).length > 0 ||
  Object.keys(p.known).length > 0 ||
  Object.keys(p.done).length > 0 ||
  p.sessions.length > 0;
