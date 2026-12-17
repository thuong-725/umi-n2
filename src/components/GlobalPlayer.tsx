import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

/** Vị trí góc trên-trái của đĩa (px). */
type Pos = { x: number; y: number };
const POS_KEY = "umi-disc-pos-v2";
const DISC = 72;
const clampPos = (p: Pos): Pos => ({
  x: Math.min(Math.max(p.x, 6), innerWidth - DISC - 6),
  y: Math.min(Math.max(p.y, 6), innerHeight - DISC - 6),
});
/** Neo khung theo góc gần đĩa nhất, để hộp điều khiển mở về phía còn chỗ trống. */
function anchor(p: Pos) {
  const left = p.x + DISC / 2 < innerWidth / 2;
  const top = p.y + DISC / 2 < innerHeight / 2;
  return {
    cls: " placed" + (left ? " left" : "") + (top ? " down" : ""),
    style: {
      // Giới hạn bề rộng hộp điều khiển trên máy tính; trên điện thoại hộp trải ngang, đặt sát trên/dưới đĩa.
      "--gp-max": `${Math.max(240, left ? innerWidth - p.x - 12 : p.x + DISC - 12)}px`,
      "--gp-top": top ? `${p.y + DISC + 8}px` : "auto",
      "--gp-bot": top ? "auto" : `${innerHeight - p.y + 8}px`,
      ...(left ? { left: p.x, right: "auto" } : { right: innerWidth - p.x - DISC, left: "auto" }),
      ...(top ? { top: p.y, bottom: "auto" } : { bottom: innerHeight - p.y - DISC, top: "auto" }),
    } as unknown as React.CSSProperties,
  };
}
function readPos(): Pos | null {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) ?? "null") as Pos | null;
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? clampPos(p) : null;
  } catch {
    return null;
  }
}
function savePos(p: Pos) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(p));
  } catch {
    /* bỏ qua */
  }
}
import {
  CAT_LABEL, closePlayer, getPlayer, isStudy, setEngine, setExpanded, setLoading, setNeedTap, setPlayerError, setPlaying, setRate, step, toggleRepeat, usePlayer, type Track,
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
  const onListen = useLocation().pathname === "/luyen-nghe";
  const onListenRef = useRef(onListen);
  onListenRef.current = onListen;

  // ---- Kiểm tra nhạc có thật sự chạy không ----
  // iPhone/iPad (và trình duyệt chặn tự phát) bắt buộc chạm vào chính video lần đầu.
  // Nếu sau vài giây YouTube vẫn chưa phát, mở video ra kèm lời nhắc chạm vào.
  const watch = useRef<number | undefined>(undefined);
  const tapped = useRef(false); // vừa phải chạm để phát: phát được rồi thì thu lại thành đĩa
  const startWatch = () => {
    clearInterval(watch.current);
    let n = 0;
    watch.current = window.setInterval(() => {
      const p = yt.current;
      const st = getPlayer();
      n++;
      if (!p || !st.current || st.playing || st.error || !st.loading) return void clearInterval(watch.current);
      let ps = -1;
      try {
        ps = p.getPlayerState();
      } catch {
        /* trình phát chưa sẵn sàng */
      }
      if (ps === 1) return void clearInterval(watch.current);
      // Đang tải (3) thì chờ lâu hơn, mạng chậm vẫn có thể phát được.
      if ((ps !== 3 && n >= 3) || n >= 10) {
        clearInterval(watch.current);
        tapped.current = true;
        setNeedTap();
      }
    }, 1000);
  };
  useEffect(() => () => clearInterval(watch.current), []);

  // Rời trang Luyện nghe thì thu video lại thành đĩa (nhạc vẫn phát).
  useEffect(() => {
    if (!onListen && getPlayer().expanded) setExpanded(false);
  }, [onListen]);

  // ---- Kéo thả đĩa; vị trí (khoảng cách tới mép phải / dưới) được nhớ lại ----
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(readPos);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number; id: number } | null>(null);
  const moved = useRef(false);
  const onDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const rc = e.currentTarget.getBoundingClientRect();
    // Đĩa trên điện thoại nhỏ hơn DISC: căn giữa để toạ độ khớp với kích thước chuẩn.
    drag.current = { x: e.clientX, y: e.clientY, px: rc.left - (DISC - rc.width) / 2, py: rc.top - (DISC - rc.height) / 2, id: e.pointerId };
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId); // vẫn nhận sự kiện khi con trỏ ra khỏi đĩa
  };
  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!moved.current) {
      if (Math.hypot(dx, dy) < 6) return;
      moved.current = true;
      setDragging(true);
    }
    setPos(clampPos({ x: d.px + dx, y: d.py + dy }));
  };
  const onUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag.current || drag.current.id !== e.pointerId) return;
    drag.current = null;
    if (moved.current) {
      setDragging(false);
      setPos((p) => (p ? (savePos(p), p) : p));
      setTimeout(() => (moved.current = false), 0); // để onClick ngay sau đó bỏ qua
    }
  };
  useEffect(() => {
    const fit = () => setPos((p) => (p ? clampPos(p) : p));
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  // ---- Trình phát YouTube: tạo sẵn một lần (ẩn), giữ suốt phiên ----
  // Tạo sẵn để khi bấm Phát, lệnh phát được gửi ngay trong lúc chạm: iPhone/iPad
  // chặn tiếng nếu lệnh phát đến sau khi trình phát mới được tạo xong.
  const created = useRef(false);
  const load = (p: YTPlayer, t: Track) => {
    loaded.current = t.key;
    try {
      if (t.ref.kind === "playlist") p.loadPlaylist({ list: t.ref.list, listType: "playlist", index: 0 });
      else p.loadVideoById(t.ref.id);
    } catch {
      setPlayerError("Không phát được video này.");
    }
    startWatch();
  };
  useEffect(() => {
    if (!(s.warm || cur) || created.current) return;
    created.current = true;
    loadYouTubeApi().then(
      (YT) => {
        if (!host.current) return;
        host.current.innerHTML = "";
        const el = document.createElement("div");
        host.current.appendChild(el);
        // Tạo sẵn kèm một video thật (chỉ nạp, không phát): Safari hay báo lỗi với trình phát rỗng.
        // Dùng youtube.com thường: youtube-nocookie.com dễ bị chế độ chống theo dõi của Safari chặn.
        const st = getPlayer();
        const vid = (t?: Track | null) => (t?.ref.kind === "video" ? t.ref.id : undefined);
        const seedId = vid(st.current) ?? vid(st.library.find((t) => t.ref.kind === "video"));
        new YT.Player(el, {
          width: "100%",
          height: "100%",
          ...(seedId ? { videoId: seedId } : {}),
          playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: (e: { target: YTPlayer }) => {
              const p = e.target;
              yt.current = p;
              setEngine((t) => load(p, t));
              // Đã bấm phát trước khi trình phát sẵn sàng: nạp luôn bài đó.
              const c = getPlayer().current;
              if (c && loaded.current !== c.key) load(p, c);
            },
            onStateChange: (e: { data: number; target: YTPlayer }) => {
              if (e.data === 1) {
                setPlaying(true);
                setPlayerError(null);
                const st = getPlayer();
                if (st.current && isStudy(st.current.cat)) e.target.setPlaybackRate(st.rate);
                // Vừa chạm vào video để bật: nhạc giải trí hoặc đang ở trang khác thì thu lại thành đĩa.
                if (tapped.current) {
                  tapped.current = false;
                  const c = st.current;
                  if (c && (!isStudy(c.cat) || !onListenRef.current)) setTimeout(() => setExpanded(false), 900);
                }
              } else if (e.data === 2) setPlaying(false);
              else if (e.data === 0) onEnded(e.target);
            },
            onError: (e: { data: number; target: YTPlayer }) => {
              const c = getPlayer().current;
              // Lỗi 5 thường là trình duyệt (Safari/iPhone) chặn tự phát chứ không phải video hỏng:
              // nạp lại video và hiện ra để bấm nút phát của YouTube, không bỏ qua bài.
              if (e.data === 5 && c) {
                clearInterval(watch.current);
                try {
                  if (c.ref.kind === "playlist") e.target.cuePlaylist({ list: c.ref.list, listType: "playlist", index: 0 });
                  else e.target.cueVideoById(c.ref.id);
                } catch {
                  /* bỏ qua */
                }
                tapped.current = true;
                setPlayerError(null);
                setNeedTap();
                return;
              }
              setPlayerError(ERR[e.data] ?? "Không phát được video này.");
              setPlaying(false);
              if (getPlayer().queue.length > 1) setTimeout(() => getPlayer().error && step(1), 2500);
            },
          },
        });
      },
      () => {
        created.current = false;
        if (getPlayer().current) setPlayerError("Không tải được trình phát YouTube. Kiểm tra kết nối mạng.");
      },
    );
  }, [s.warm, cur]);
  useEffect(() => () => setEngine(null), []);

  // Đổi bài mà chưa được nạp (dự phòng) / tắt nhạc thì dừng nhưng giữ trình phát.
  useEffect(() => {
    const p = yt.current;
    if (!cur) {
      clearInterval(watch.current);
      loaded.current = null;
      try {
        p?.stopVideo();
      } catch {
        /* bỏ qua */
      }
      return;
    }
    if (p && loaded.current !== cur.key) load(p, cur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    else {
      p.playVideo();
      setLoading(true);
      startWatch();
    }
  };
  const nextRate = () => setRate(RATES[(RATES.indexOf(s.rate) + 1) % RATES.length] ?? 1);
  const many = s.queue.length > 1;
  const thumb = cur ? ytThumb(cur.ref) : null;
  const open = s.expanded;
  // Video chỉ hiện ở trang Luyện nghe; trang khác chỉ có hộp điều khiển nhỏ (nhạc vẫn chạy).
  // Trừ khi cần chạm vào video để bật tiếng (iPhone): lúc đó hiện video ở mọi trang.
  const video = open && (onListen || s.needTap);
  const ti = open ? 0 : -1;
  const at = pos ? anchor(pos) : null;

  return (
    <div
      ref={box}
      className={"gp" + (cur ? "" : " empty") + (open ? " open" : "") + (video ? "" : " novideo") + (at?.cls ?? "")}
      style={at?.style}
      role="region"
      aria-label="Trình phát nhạc"
      aria-hidden={!cur}
    >
      {/* Khi đóng hoặc ở trang khác, video vẫn nằm trong trang (đẩy ra ngoài màn hình) để nhạc không bị tắt. */}
      <div className="gp-panel glass" aria-hidden={!open}>
        {s.needTap && video && (
          <p className="gp-tap" role="status">👆 Chạm vào video một lần để bật tiếng (iPhone/iPad yêu cầu). Sau đó nhạc tự chạy tiếp.</p>
        )}
        <div className="gp-video" ref={host} />
        {cur && (
          <div className="gp-bar">
            <Link className="gp-info" to={`/luyen-nghe${cur.cat === "hoi-thoai" ? "" : `?loai=${cur.cat}`}`} title={cur.title} tabIndex={ti}>
              <b>{cur.title}</b>
              <span>{s.error ?? CAT_LABEL[cur.cat] + (s.playing ? " · đang phát" : s.needTap ? " · chạm vào video để phát" : s.loading ? " · đang tải…" : " · tạm dừng")}</span>
            </Link>
            <div className="gp-ctl">
              {many && <button className="gp-b" tabIndex={ti} aria-label="Bài trước" onClick={() => step(-1)}>⏮</button>}
              <button className="gp-b gp-main" tabIndex={ti} aria-label={s.playing ? "Tạm dừng" : "Phát"} onClick={toggle}>{s.playing ? "⏸" : "▶"}</button>
              {many && <button className="gp-b" tabIndex={ti} aria-label="Bài tiếp" onClick={() => step(1)}>⏭</button>}
              <button className={"gp-b" + (s.repeat ? " on" : "")} tabIndex={ti} aria-label="Lặp lại bài này" aria-pressed={s.repeat} onClick={toggleRepeat}>🔁</button>
              {isStudy(cur.cat) && video && <button className="gp-b gp-rate" tabIndex={ti} aria-label="Tốc độ phát" onClick={nextRate}>{s.rate}×</button>}
              {!onListen && (
                <Link className="gp-b gp-go" tabIndex={ti} to={`/luyen-nghe${cur.cat === "hoi-thoai" ? "" : `?loai=${cur.cat}`}`} aria-label="Mở trang Luyện nghe để xem video">📺</Link>
              )}
              <button className="gp-b" tabIndex={ti} aria-label="Thu nhỏ thành đĩa" onClick={() => setExpanded(false)}>▾</button>
            </div>
          </div>
        )}
      </div>
      {cur && (
        <div className="gp-dock">
          <button
            className={"gp-disc" + (s.playing ? " spin" : s.loading ? " wait" : "") + (dragging ? " drag" : "")}
            aria-label={open ? "Thu nhỏ trình phát" : `Mở trình phát: ${cur.title}`}
            title="Bấm để mở · giữ và kéo để di chuyển"
            aria-expanded={open}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={() => {
              if (moved.current) return; // vừa kéo xong: không tính là bấm
              setExpanded(!open);
            }}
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
