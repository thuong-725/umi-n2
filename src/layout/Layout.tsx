import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Effects } from "../components/Effects";
import { GlobalPlayer } from "../components/GlobalPlayer";
import { Logo } from "../components/Logo";
import { Toast } from "../components/ui";
import { answerMerge, signOut, useAuth, viError } from "../lib/auth";
import { Modal } from "../components/kit";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { SYNC_LABEL, useSyncStatus } from "../pages/Account";
import { toast } from "../components/ui";
import { stopSpeech, useSpeech } from "../lib/speech";
import { useProgress } from "../lib/progressStore";

/** Tiêu đề tab: "Umi · <tên trang>". */
export function useTitle(name: string) {
  useEffect(() => {
    document.title = `Umi · ${name}`;
  }, [name]);
}

const NAV = [
  { to: "/", label: "Trang chủ", icon: "🏠", tab: true },
  { to: "/hoc-bai", label: "Học bài", icon: "📚", tab: true },
  { to: "/tu-vung", label: "Từ vựng", icon: "🔤", tab: true },
  { to: "/ngu-phap", label: "Ngữ pháp", icon: "📝", tab: true },
  { to: "/kanji", label: "Kanji", icon: "字", tab: true },
  { to: "/chuyen-de", label: "Chuyên đề", icon: "🧩", tab: true },
  { to: "/luyen-nghe", label: "Luyện nghe", icon: "🎧", tab: false },
  { to: "/can-on", label: "Từ cần ôn", icon: "🔁", tab: false, extra: true },
  { to: "/luyen-tap", label: "Luyện tập", icon: "🎯", tab: true },
];

function AccountMenu() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const from = { from: loc.pathname + loc.search };
  const sync = useSyncStatus();
  const nav = useNavigate();
  const logout = async () => {
    setOpen(false);
    try {
      await signOut();
      toast("Đã đăng xuất. Hẹn gặp lại 🌸");
      nav("/");
    } catch (e) {
      toast(viError(e));
    }
  };
  return (
    <div className="acct" ref={ref}>
      {!user && (
        <span className="acct-guest">
          <Link className="btn ghost" to="/dang-nhap" state={from}>Đăng nhập</Link>
          <Link className="btn pri" to="/dang-ky" state={from}>Đăng ký</Link>
        </span>
      )}
      <button
        className={"avatar" + (user ? "" : " guest")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={user ? `Tài khoản của ${user.displayName}` : "Mở menu"}
        onClick={() => setOpen((o) => !o)}
      >
        {user ? user.avatar : "☰"}
      </button>
      {open && (
        <div className="menu glass" role="menu">
          {user && <div className="menu-h"><b>{user.displayName}</b><span>{user.email}</span><span className="sync-s">{SYNC_LABEL[sync]}</span></div>}
          <Link role="menuitem" to="/luyen-nghe">🎧 Luyện nghe & nhạc chill</Link>
          <Link role="menuitem" to="/can-on">🔁 Từ cần ôn</Link>
          <Link role="menuitem" to="/luyen-tap/lich-su">🗂 Lịch sử luyện tập</Link>
          {user ? (
            <>
              <Link role="menuitem" to="/tai-khoan">👤 Tài khoản</Link>
              <Link role="menuitem" to="/cai-dat">⚙️ Cài đặt</Link>
              <button role="menuitem" onClick={logout}>↩ Đăng xuất</button>
            </>
          ) : (
            <>
              <Link role="menuitem" to="/cai-dat">⚙️ Cài đặt</Link>
              <Link role="menuitem" to="/dang-nhap" state={from}>🔑 Đăng nhập</Link>
              <Link role="menuitem" to="/dang-ky" state={from}>✨ Đăng ký</Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { settings } = useProgress();
  const { ready, available } = useSpeech();
  const { user, askMerge, recovery, configured } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (recovery && loc.pathname !== "/dat-lai-mat-khau") navigate("/dat-lai-mat-khau");
  }, [recovery, loc.pathname, navigate]);

  useEffect(() => {
    stopSpeech();
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    const el = document.documentElement;
    if (settings.theme === "auto") el.removeAttribute("data-theme");
    else el.setAttribute("data-theme", settings.theme);
  }, [settings.theme]);

  const end = (to: string) => to === "/";
  return (
    <>
      <Effects effect={settings.effect} />
      <a className="skip" href="#main">Bỏ qua menu</a>
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand" aria-label="Umi · về trang chủ"><Logo /></Link>
          <nav className="mainnav" aria-label="Menu chính">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={end(n.to)} className={({ isActive }) => (isActive ? "active" : "") + ("extra" in n && n.extra ? " nav-extra" : "")}>{n.label}</NavLink>
            ))}
          </nav>
          <AccountMenu />
        </div>
      </header>
      <main id="main" className="page">
        {configured && !user && loc.pathname !== "/dang-nhap" && loc.pathname !== "/dang-ky" && (
          <div className="wrap"><p className="guest-bar">☁️ <Link to="/dang-nhap" state={{ from: loc.pathname }}>Đăng nhập</Link> để lưu tiến độ trên mọi thiết bị.</p></div>
        )}
        {ready && !available && (
          <div className="wrap"><p className="notice">🔇 Máy này chưa có giọng đọc tiếng Nhật nên tạm ẩn phần nghe. Xem hướng dẫn cài giọng trong <Link to="/cai-dat">Cài đặt</Link>.</p></div>
        )}
        <ErrorBoundary resetKey={loc.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      <footer className="foot">
        <div className="wrap foot-in">
          <span>🌸 <b>Umi</b> · Học tiếng Nhật N2</span>
          <nav aria-label="Liên kết chân trang">
            <Link to="/hoc-bai">Học bài</Link>
            <Link to="/luyen-tap">Luyện tập</Link>
            <Link to="/cai-dat">Cài đặt</Link>
          </nav>
          <small>Câu ví dụ và lời giải do Umi tự biên soạn. Tiến độ {user ? "lưu trong tài khoản" : "lưu trên máy này"}.</small>
        </div>
      </footer>
      <nav className="tabbar" aria-label="Menu chính">
        {NAV.filter((n) => n.tab).map((n) => (
          <NavLink key={n.to} to={n.to} end={end(n.to)}>
            <span aria-hidden="true">{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
      <Modal
        open={askMerge}
        title="Chuyển tiến độ trên máy này vào tài khoản?"
        onClose={() => answerMerge(false)}
        actions={<><button className="sec" onClick={() => answerMerge(false)}>Không, bỏ qua</button><button className="go" style={{ margin: 0 }} onClick={() => answerMerge(true)}>Đồng ý, chuyển vào</button></>}
      >
        Máy này có tiến độ học từ lúc bạn chưa đăng nhập. Umi sẽ gộp vào tài khoản: mỗi từ lấy hộp ôn cao hơn và cộng dồn số lần đúng/sai.
      </Modal>
      <GlobalPlayer />
      <Toast />
    </>
  );
}
