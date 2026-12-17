import { useCallback, useEffect, useRef, useState } from "react";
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

type NavItem = { to: string; label: string; icon: string; tab?: boolean; extra?: boolean; desc?: string };
const NAV: NavItem[] = [
  { to: "/", label: "Trang chủ", icon: "🏠", tab: true },
  { to: "/hoc-bai", label: "Học bài", icon: "📚", tab: true },
  { to: "/tu-vung", label: "Từ vựng", icon: "🔤", tab: true },
  { to: "/ngu-phap", label: "Ngữ pháp", icon: "📝", desc: "Mẫu câu N2" },
  { to: "/kanji", label: "Kanji", icon: "字", tab: true },
  { to: "/chuyen-de", label: "Chuyên đề", icon: "🧩", desc: "Katakana, từ láy" },
  { to: "/luyen-nghe", label: "Luyện nghe", icon: "🎧", desc: "JLPT, nhạc chill" },
  { to: "/can-on", label: "Từ cần ôn", icon: "🔁", extra: true, desc: "Từ hay sai" },
  { to: "/luyen-tap", label: "Luyện tập", icon: "🎯", desc: "Làm bài, thi thử" },
];
/** Điện thoại: 4 mục chính ở thanh dưới, phần còn lại nằm trong "Thêm". */
const MORE: NavItem[] = [
  ...NAV.filter((n) => !n.tab),
  { to: "/luyen-tap/lich-su", label: "Lịch sử", icon: "🗂", desc: "Các lần luyện tập" },
  { to: "/cai-dat", label: "Cài đặt", icon: "⚙️", desc: "Giao diện" },
];
const inMore = (path: string) => MORE.some((m) => path === m.to || path.startsWith(m.to + "/")) || path.startsWith("/lam-bai");

/** Bảng "Thêm" trượt lên từ dưới (kiểu ứng dụng điện thoại). */
function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.classList.add("sheet-open");
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.classList.remove("sheet-open");
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Thêm mục" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-h">
          <b>Thêm</b>
          <button className="sheet-x" aria-label="Đóng" onClick={onClose}>✕</button>
        </div>
        <nav className="sheet-grid" aria-label="Các mục khác">
          {MORE.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === "/luyen-tap"} onClick={onClose}>
              <span className="sheet-ico" aria-hidden="true">{m.icon}</span>
              <b>{m.label}</b>
              {m.desc && <small>{m.desc}</small>}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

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
  const [more, setMore] = useState(false);
  const closeMore = useCallback(() => setMore(false), []);

  useEffect(() => {
    setMore(false);
    stopSpeech();
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    const el = document.documentElement;
    if (settings.theme === "auto") el.removeAttribute("data-theme");
    else el.setAttribute("data-theme", settings.theme);
  }, [settings.theme]);
  useEffect(() => {
    const el = document.documentElement;
    if (settings.skin === "ocean") el.setAttribute("data-skin", "ocean");
    else el.removeAttribute("data-skin");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", settings.skin === "ocean" ? "#1a86cc" : "#e2588a");
  }, [settings.skin]);

  const end = (to: string) => to === "/";
  return (
    <>
      <Effects effect={settings.effect} />
      <a className="skip" href="#main">Bỏ qua menu</a>
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand" aria-label="Umi · về trang chủ"><Logo skin={settings.skin} /></Link>
          <nav className="mainnav" aria-label="Menu chính">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={end(n.to)} className={({ isActive }) => (isActive ? "active" : "") + (n.extra ? " nav-extra" : "")}>{n.label}</NavLink>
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
          <span>{settings.skin === "ocean" ? "🌊" : "🌸"} <b>Umi</b> · Học tiếng Nhật N2</span>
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
          <NavLink key={n.to} to={n.to} end={end(n.to)} className={({ isActive }) => (isActive && !more ? "active" : "")}>
            <span className="tab-ico" aria-hidden="true">{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
        <button
          className={more || inMore(loc.pathname) ? "active" : ""}
          aria-haspopup="dialog"
          aria-expanded={more}
          onClick={() => setMore((o) => !o)}
        >
          <span className="tab-ico" aria-hidden="true">☰</span>
          Thêm
        </button>
      </nav>
      <MoreSheet open={more} onClose={closeMore} />
      <GlobalPlayer />
      <Toast />
    </>
  );
}
