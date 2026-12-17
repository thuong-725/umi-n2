import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Effects } from "../components/Effects";
import { GlobalPlayer } from "../components/GlobalPlayer";
import { Logo } from "../components/Logo";
import { Toast } from "../components/ui";
import { ErrorBoundary } from "../components/ErrorBoundary";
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
  { to: "/luyen-nghe", label: "Luyện nghe", short: "Nghe", icon: "🎧", tab: true },
  { to: "/can-on", label: "Từ cần ôn", icon: "🔁", tab: false, extra: true },
  { to: "/luyen-tap", label: "Luyện tập", icon: "🎯", tab: true },
];

/** Menu ☰ góc phải: các trang phụ. */
function SiteMenu() {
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
  return (
    <div className="acct" ref={ref}>
      <button className="avatar guest" aria-haspopup="menu" aria-expanded={open} aria-label="Mở menu" onClick={() => setOpen((o) => !o)}>☰</button>
      {open && (
        <div className="menu glass" role="menu">
          <Link role="menuitem" to="/can-on">🔁 Từ cần ôn</Link>
          <Link role="menuitem" to="/luyen-tap/lich-su">🗂 Lịch sử luyện tập</Link>
          <Link role="menuitem" to="/cai-dat">⚙️ Cài đặt</Link>
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { settings } = useProgress();
  const { ready, available } = useSpeech();
  const loc = useLocation();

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
          <SiteMenu />
        </div>
      </header>
      <main id="main" className="page">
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
          <small>Câu ví dụ và lời giải do Umi tự biên soạn. Tiến độ lưu trên trình duyệt của máy này.</small>
        </div>
      </footer>
      <nav className="tabbar" aria-label="Menu chính">
        {NAV.filter((n) => n.tab).map((n) => (
          <NavLink key={n.to} to={n.to} end={end(n.to)} aria-label={n.label}>
            <span aria-hidden="true">{n.icon}</span>
            {"short" in n ? n.short : n.label}
          </NavLink>
        ))}
      </nav>
      <GlobalPlayer />
      <Toast />
    </>
  );
}
