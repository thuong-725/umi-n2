/** Phân tích link YouTube: video thường, youtu.be, shorts, live, embed, hoặc playlist. */
export type YtRef = { kind: "video"; id: string; list?: string } | { kind: "playlist"; list: string };

const VID = /^[\w-]{11}$/;
const LIST = /^[\w-]{10,}$/;

export function parseYouTube(input: string): YtRef | null {
  const s = input.trim();
  if (VID.test(s)) return { kind: "video", id: s };
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const list = u.searchParams.get("list") ?? undefined;
  const okList = list && LIST.test(list) ? list : undefined;
  let id: string | undefined;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v") ?? undefined;
    else {
      const m = u.pathname.match(/^\/(?:shorts|live|embed|v)\/([\w-]{11})/);
      if (m) id = m[1];
      else if (u.pathname === "/playlist" && okList) return { kind: "playlist", list: okList };
    }
  } else return null;
  if (id && VID.test(id)) return okList ? { kind: "video", id, list: okList } : { kind: "video", id };
  if (okList) return { kind: "playlist", list: okList };
  return null;
}

/** Khoá duy nhất của một link (để chống thêm trùng). */
export const ytKey = (r: YtRef) => (r.kind === "playlist" ? `list:${r.list}` : `v:${r.id}`);
/** Mix của YouTube có dạng RD + id video gốc: lấy ảnh của video gốc làm ảnh bìa. */
export const isMix = (r: YtRef): r is { kind: "playlist"; list: string } => r.kind === "playlist" && /^RD[\w-]{11}$/.test(r.list);
export const ytThumb = (r: YtRef) =>
  r.kind === "video" ? `https://i.ytimg.com/vi/${r.id}/mqdefault.jpg` : isMix(r) ? `https://i.ytimg.com/vi/${r.list.slice(2)}/mqdefault.jpg` : null;
export const ytUrl = (r: YtRef) =>
  r.kind === "playlist" ? `https://www.youtube.com/playlist?list=${r.list}` : `https://www.youtube.com/watch?v=${r.id}${r.list ? `&list=${r.list}` : ""}`;

/** Lấy tiêu đề video qua oEmbed của YouTube; lỗi thì trả về null. */
export async function fetchYtTitle(r: YtRef): Promise<string | null> {
  try {
    // oEmbed không nhận Mix (RD…): hỏi tên của video gốc.
    const q: YtRef = isMix(r) ? { kind: "video", id: r.list.slice(2) } : r;
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(ytUrl(q))}`);
    if (!res.ok) return null;
    const j = (await res.json()) as { title?: string };
    return j.title?.trim() || null;
  } catch {
    return null;
  }
}

// ---- IFrame Player API (tải một lần, khi cần) ----
export type YTPlayer = {
  loadVideoById(id: string): void;
  loadPlaylist(o: { list: string; listType: "playlist"; index?: number }): void;
  cueVideoById(id: string): void;
  cuePlaylist(o: { list: string; listType: "playlist"; index?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  getPlayerState(): number;
  stopVideo(): void;
  nextVideo(): void;
  previousVideo(): void;
  getPlaylist(): string[] | null;
  getPlaylistIndex(): number;
  setPlaybackRate(r: number): void;
  setVolume(v: number): void;
  destroy(): void;
};
type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 };
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise<YTNamespace>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      s.remove();
      reject(new Error("Không tải được trình phát YouTube"));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}
