import type { Boxes } from "./leitner";
import type { Lang } from "./types";

export const STORAGE_KEY = "n2-progress";
export const CURRENT_VERSION = 2;

export type Settings = {
  lang: Lang;
  rate: 0.7 | 0.85 | 1;
  autoRead: boolean;
  theme: "auto" | "light" | "dark";
  /** hiệu ứng nền */
  effect: Effect;
};

export type Effect = "sakura" | "snow" | "glitter" | "snowGlitter" | "off";

export type Progress = {
  version: typeof CURRENT_VERSION;
  /** điểm "yếu" theo id */
  weak: Record<string, number>;
  /** thẻ đã thuộc (flashcard) */
  known: Record<string, 1>;
  /** bài đã học xong (ghi đè defaultDone) */
  done: Record<string, boolean>;
  /** hộp Leitner */
  boxes: Boxes;
  /** id các từ đã ôn theo ngày (YYYY-MM-DD) */
  days: Record<string, string[]>;
  settings: Settings;
  /** bài mở gần nhất (thẻ "Tiếp tục học") */
  recent?: number;
};

export const DEFAULT_SETTINGS: Settings = { lang: "vi", rate: 0.85, autoRead: false, theme: "auto", effect: "sakura" };

export const emptyProgress = (): Progress => ({
  version: CURRENT_VERSION,
  weak: {},
  known: {},
  done: {},
  boxes: {},
  days: {},
  settings: { ...DEFAULT_SETTINGS },
});

type AnyObj = Record<string, unknown>;
const obj = (v: unknown): AnyObj => (v && typeof v === "object" && !Array.isArray(v) ? (v as AnyObj) : {});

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
 * v2 = thêm Leitner, nhật ký ngày học, cài đặt; key là id "w0011".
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
  return {
    ...base,
    weak: obj(d.weak) as Progress["weak"],
    known: obj(d.known) as Progress["known"],
    done: obj(d.done) as Progress["done"],
    boxes: obj(d.boxes) as Progress["boxes"],
    days: obj(d.days) as Progress["days"],
    settings: { ...base.settings, ...(obj(d.settings) as Partial<Settings>) },
    ...(typeof d.recent === "number" ? { recent: d.recent } : {}),
  };
}

type KV = Pick<Storage, "getItem" | "setItem">;
const ls = (): KV | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export function loadProgress(store: KV | null = ls()): Progress {
  try {
    const s = store?.getItem(STORAGE_KEY);
    if (s) return migrate(JSON.parse(s));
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

export function saveProgress(p: Progress, store: KV | null = ls()): void {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    /* hết dung lượng hoặc chế độ riêng tư */
  }
}
