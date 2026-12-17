import { useSyncExternalStore } from "react";
import builtIn from "../data/listening.json";
import { parseYouTube, ytKey, type YtRef } from "./youtube";

export type ListenCat = "hoi-thoai" | "jlpt" | "nhac";
export const LISTEN_CATS: ListenCat[] = ["hoi-thoai", "jlpt", "nhac"];
/** Loại có video cần xem (mở to, có chỉnh tốc độ). Nhạc thì chỉ hiện đĩa. */
export const CAT_LABEL: Record<ListenCat, string> = { "hoi-thoai": "💬 Hội thoại", jlpt: "📝 Nghe JLPT", nhac: "🎵 Nhạc giải trí" };
export const isStudy = (c: ListenCat) => c !== "nhac";
export type Track = { key: string; ref: YtRef; title: string; cat: ListenCat; custom: boolean };

const LS_KEY = "umi-listen-v1";

type Saved = { key: string; url: string; title: string; cat: ListenCat };

function toTrack(url: string, title: string, cat: ListenCat, custom: boolean): Track | null {
  const ref = parseYouTube(url);
  return ref ? { key: ytKey(ref) + "@" + cat, ref, title, cat, custom } : null;
}

const BUILT_IN: Track[] = LISTEN_CATS.flatMap((cat) =>
  ((builtIn as Record<ListenCat, { url: string; title: string }[]>)[cat] ?? []).flatMap((x) => {
    const t = toTrack(x.url, x.title, cat, false);
    return t ? [t] : [];
  }),
);

function readCustom(): Track[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) ?? "[]") as Saved[];
    if (!Array.isArray(raw)) return [];
    // Bản cũ chỉ có "nghe" / "nhac": "nghe" chuyển thành "hoi-thoai".
    const cat = (c: string): ListenCat => (LISTEN_CATS.includes(c as ListenCat) ? (c as ListenCat) : "hoi-thoai");
    return raw.flatMap((x) => { const t = toTrack(x.url, x.title, cat(x.cat), true); return t ? [t] : []; });
  } catch {
    return [];
  }
}
function saveCustom(ts: Track[]) {
  const data: Saved[] = ts.filter((t) => t.custom).map((t) => ({
    key: t.key,
    url: t.ref.kind === "playlist" ? `https://www.youtube.com/playlist?list=${t.ref.list}` : `https://youtu.be/${t.ref.id}${t.ref.list ? `?list=${t.ref.list}` : ""}`,
    title: t.title,
    cat: t.cat,
  }));
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
  } catch {
    /* hết dung lượng hoặc chế độ riêng tư: bỏ qua */
  }
}

export type PlayerState = {
  library: Track[];
  current: Track | null;
  queue: string[]; // các key theo thứ tự phát
  playing: boolean;
  expanded: boolean;
  repeat: boolean;
  rate: number;
  error: string | null;
  /** Đã gửi lệnh phát nhưng YouTube chưa báo là đang chạy. */
  loading: boolean;
  /** Trình duyệt chặn tự phát (iPhone/iPad): cần chạm vào video một lần. */
  needTap: boolean;
  /** Đã yêu cầu tạo sẵn trình phát YouTube (ẩn). */
  warm: boolean;
};

let state: PlayerState = {
  library: [...BUILT_IN, ...readCustom().filter((t) => !BUILT_IN.some((b) => b.key === t.key))],
  current: null,
  queue: [],
  playing: false,
  expanded: false,
  repeat: false,
  rate: 1,
  error: null,
  loading: false,
  needTap: false,
  warm: false,
};
const subs = new Set<() => void>();
function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const getPlayer = () => state;
export const usePlayer = () => useSyncExternalStore(subscribe, getPlayer, getPlayer);

export const tracksOf = (cat: ListenCat, lib = state.library) => lib.filter((t) => t.cat === cat);

/** Thêm link; trả về thông báo lỗi (chuỗi) hoặc track mới. */
export function addTrack(url: string, title: string, cat: ListenCat): Track | string {
  const t = toTrack(url, title.trim() || "Video YouTube", cat, true);
  if (!t) return "Link không phải video hoặc playlist YouTube.";
  if (state.library.some((x) => x.key === t.key)) return "Link này đã có trong danh sách.";
  const library = [...state.library, t];
  set({ library });
  saveCustom(library);
  return t;
}
export function renameTrack(key: string, title: string) {
  const library = state.library.map((t) => (t.key === key ? { ...t, title } : t));
  set({ library, current: state.current?.key === key ? { ...state.current, title } : state.current });
  saveCustom(library);
}
export function removeTrack(key: string) {
  const library = state.library.filter((t) => t.key !== key);
  set({ library, queue: state.queue.filter((k) => k !== key) });
  saveCustom(library);
}

const shuffled = <T,>(a: T[]) => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/**
 * Trình phát YouTube đã sẵn sàng thì GlobalPlayer gắn hàm nạp bài vào đây.
 * play()/step() gọi nó NGAY trong lúc người dùng chạm (không chờ React vẽ lại),
 * vì iPhone/iPad chỉ cho phát có tiếng khi lệnh đi kèm một lần chạm.
 */
let engine: ((t: Track) => void) | null = null;
export const setEngine = (e: ((t: Track) => void) | null) => {
  engine = e;
};
export const warmPlayer = () => !state.warm && set({ warm: true });

/** Phát một track; hàng đợi là các track cùng loại (theo thứ tự hoặc trộn). */
export function play(t: Track, opts: { shuffle?: boolean } = {}) {
  const keys = tracksOf(t.cat).map((x) => x.key);
  const rest = keys.filter((k) => k !== t.key);
  const queue = [t.key, ...(opts.shuffle ? shuffled(rest) : [...rest.slice(keys.indexOf(t.key)), ...rest.slice(0, keys.indexOf(t.key))])];
  set({ current: t, queue, playing: false, loading: true, error: null, expanded: isStudy(t.cat) || state.needTap, rate: isStudy(t.cat) ? state.rate : 1 });
  engine?.(t);
}
export function playAll(cat: ListenCat, shuffle = false) {
  const ts = tracksOf(cat);
  if (!ts.length) return;
  play(shuffle ? ts[Math.floor(Math.random() * ts.length)] : ts[0], { shuffle });
}
/** Chuyển bài trong hàng đợi (dir = 1 hoặc -1), vòng lại đầu khi hết. */
export function step(dir: 1 | -1) {
  const { queue, current, library } = state;
  if (!current || !queue.length) return;
  const i = queue.indexOf(current.key);
  const k = queue[(i + dir + queue.length) % queue.length];
  const t = library.find((x) => x.key === k);
  if (!t) return;
  set({ current: t, playing: false, loading: true, error: null });
  engine?.(t);
}
/** Chỉ gọi theo sự kiện thật của YouTube, để đĩa không quay khi chưa có tiếng. */
export function setPlaying(playing: boolean) {
  if (playing) {
    if (!state.playing || state.loading || state.needTap) set({ playing: true, loading: false, needTap: false });
  } else if (state.playing) set({ playing: false });
}
export const setLoading = (loading: boolean) => state.loading !== loading && set({ loading });
export const setNeedTap = () => !state.needTap && set({ needTap: true, loading: false, expanded: true });
export const setExpanded = (expanded: boolean) => set({ expanded });
export const toggleRepeat = () => set({ repeat: !state.repeat });
export const setRate = (rate: number) => set({ rate });
export const setPlayerError = (error: string | null) => set({ error });
export const closePlayer = () => set({ current: null, playing: false, expanded: false, error: null, loading: false, needTap: false });
