import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  closePlayer, getPlayer, setExpanded, setPlayerError, setPlaying, setRate, step, toggleRepeat, usePlayer, type Track,
} from "../lib/player";
import { loadYouTubeApi, ytThumb, type YTPlayer } from "../lib/youtube";

const RATES = [0.75, 0.9, 1, 1.25];
const ERR: Record<number, string> = {
  2: "Link video không hợp lệ.",
  5: "Trình duyệt không phát được video này.",
  100: "Video không tồn tại hoặc đã bị xoá / để riêng tư.",
  101: "Chủ video không cho phép phát trên trang khác.",
  150: "Chủ video không cho phép phát trên trang khác.",
};

/**
 * Trình phát YouTube dùng chung cho cả web.
 * Nằm trong Layout (ngoài <Outlet/>) nên chuyển trang không làm tắt nhạc.
 */
export function GlobalPlayer() {
  const s = usePlayer();
  const host = useRef<HTMLDivElement>(null);
  const yt = useRef<YTPlayer | null>(null);
  const loaded = useRef<string | null>(null);
  const cur = s.current;

  // Nạp track hiện tại vào trình phát (tạo trình phát ở lần đầu).
  useEffect(() => {
    if (!cur) {
      yt.current?.destroy();
      yt.current = null;
      loaded.current = null;
      if (host.current) host.current.innerHTML = "";
      return;
    }
    if (loaded.current === cur.key) return;
    let live = true;
    const load = (p: YTPlayer, t: Track) => {
      loaded.current = t.key;
      if (t.ref.kind === "playlist") p.loadPlaylist({ list: t.ref.list, listType: "playlist", index: 0 });
      else p.loadVideoById(t.ref.id);
    };
    if (yt.current) {
      load(yt.current, cur);
      return;
    }
    loadYouTubeApi().then(
      (YT) => {
        if (!live || !host.current || yt.current) return;
        host.current.innerHTML = "";
        const el = document.createElement("div");
        host.current.appendChild(el);
        const first = cur;
        loaded.current = first.key;
        yt.current = new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          ...(first.ref.kind === "video" ? { videoId: first.ref.id } : {}),
          playerVars: {
            autoplay: 1,
            playsinline: 1,
            rel: 0,
            ...(first.ref.kind === "playlist" ? { listType: "playlist", list: first.ref.list } : {}),
            origin: location.origin,
          },
          events: {
            onReady: (e: { target: YTPlayer }) => {
              e.target.setPlaybackRate(getPlayer().rate);
              e.target.playVideo();
            },
            onStateChange: (e: { data: number; target: YTPlayer }) => {
              if (e.data === 1) {
                setPlaying(true);
                setPlayerError(null);
              } else if (e.data === 2) setPlaying(false);
              else if (e.data === 0) onEnded(e.target);
            },
            onError: (e: { data: number }) => {
              setPlayerError(ERR[e.data] ?? "Không phát được video này.");
              setPlaying(false);
              if (getPlayer().queue.length > 1) setTimeout(() => getPlayer().error && step(1), 2500);
            },
          },
        });
      },
      () => setPlayerError("Không tải được trình phát YouTube. Kiểm tra kết nối mạng."),
    );
    return () => {
      live = false;
    };
  }, [cur]);

  useEffect(() => {
    yt.current?.setPlaybackRate(s.rate);
  }, [s.rate]);

  // Dành chỗ cho trình phát để không che nội dung cuối trang.
  useEffect(() => {
    document.body.classList.toggle("has-player", !!cur);
    return () => document.body.classList.remove("has-player");
  }, [cur]);

  function onEnded(p: YTPlayer) {
    const st = getPlayer();
    const t = st.current;
    if (!t) return;
    if (t.ref.kind === "playlist") {
      const list = p.getPlaylist();
      if (list && p.getPlaylistIndex() < list.length - 1) return; // YouTube tự chuyển trong playlist
      if (st.repeat || st.queue.length <= 1) return p.loadPlaylist({ list: t.ref.list, listType: "playlist", index: 0 });
      return step(1);
    }
    if (st.repeat || st.queue.length <= 1) return p.loadVideoById(t.ref.id);
    step(1);
  }

  const toggle = () => {
    const p = yt.current;
    if (!p) return;
    if (s.playing) p.pauseVideo();
    else p.playVideo();
  };
  const nextRate = () => setRate(RATES[(RATES.indexOf(s.rate) + 1) % RATES.length] ?? 1);
  const many = s.queue.length > 1;
  const thumb = cur ? ytThumb(cur.ref) : null;
  const open = s.expanded;

  return (
    <div className={"gp" + (open ? " open" : "")} role="region" aria-label="Trình phát nhạc" hidden={!cur}>
      {/* Bảng điều khiển: khi đóng vẫn giữ video trong trang (đẩy ra ngoài màn hình) để nhạc không bị tắt. */}
      <div className="gp-panel glass" aria-hidden={!open}>
        <div className="gp-video" ref={host} />
        {cur && (
          <div className="gp-bar">
            <Link className="gp-info" to={`/luyen-nghe${cur.cat === "nhac" ? "?loai=nhac" : ""}`} title={cur.title} tabIndex={open ? 0 : -1}>
              <b>{cur.title}</b>
              <span>{s.error ?? (cur.cat === "nhac" ? "🎵 Nhạc chill" : "🎧 Luyện nghe") + (s.playing ? " · đang phát" : " · tạm dừng")}</span>
            </Link>
            <div className="gp-ctl">
              {many && <button className="gp-b" tabIndex={open ? 0 : -1} aria-label="Bài trước" onClick={() => step(-1)}>⏮</button>}
              <button className="gp-b gp-main" tabIndex={open ? 0 : -1} aria-label={s.playing ? "Tạm dừng" : "Phát"} onClick={toggle}>{s.playing ? "⏸" : "▶"}</button>
              {many && <button className="gp-b" tabIndex={open ? 0 : -1} aria-label="Bài tiếp" onClick={() => step(1)}>⏭</button>}
              <button className={"gp-b" + (s.repeat ? " on" : "")} tabIndex={open ? 0 : -1} aria-label="Lặp lại bài này" aria-pressed={s.repeat} onClick={toggleRepeat}>🔁</button>
              {cur.cat === "nghe" && <button className="gp-b gp-rate" tabIndex={open ? 0 : -1} aria-label="Tốc độ phát" onClick={nextRate}>{s.rate}×</button>}
              <button className="gp-b" tabIndex={open ? 0 : -1} aria-label="Thu nhỏ thành đĩa" onClick={() => setExpanded(false)}>▾</button>
            </div>
          </div>
        )}
      </div>
      {cur && (
        <div className="gp-dock">
          <button
            className={"gp-disc" + (s.playing ? " spin" : "")}
            aria-label={open ? "Thu nhỏ trình phát" : `Mở trình phát: ${cur.title}`}
            aria-expanded={open}
            onClick={() => setExpanded(!open)}
          >
            <span className="gp-vinyl" aria-hidden="true">
              <span className="gp-label" style={thumb ? { backgroundImage: `url(${thumb})` } : undefined} />
            </span>
          </button>
          <button className="gp-x" aria-label="Tắt nhạc" onClick={closePlayer}>✕</button>
        </div>
      )}
    </div>
  );
}
