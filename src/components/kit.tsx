import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useProgress } from "../lib/progressStore";

/** Bộ component dùng chung cho các trang. */
export function PageHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="ph">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Card({ children, className = "", as: Tag = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "article" | "div" } & Record<string, unknown>) {
  return <Tag className={"glass card " + className} {...rest}>{children}</Tag>;
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div className="prog" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: string; title: ReactNode; children?: ReactNode }) {
  const ocean = useProgress().settings.skin === "ocean";
  icon ??= ocean ? "🐚" : "🌸";
  return (
    <div className="glass empty-st">
      <div className="ico" aria-hidden="true">{icon}</div>
      <h2>{title}</h2>
      {children && <div className="mut">{children}</div>}
    </div>
  );
}

export function ButtonLink({ to, children, kind = "primary", state }: { to: string; children: ReactNode; kind?: "primary" | "secondary"; state?: unknown }) {
  return <Link to={to} state={state} className={kind === "primary" ? "btn go" : "btn sec"}>{children}</Link>;
}

export function Stat({ value, label, icon }: { value: ReactNode; label: string; icon?: string }) {
  return (
    <div className="glass stat">
      <div className="v">{icon && <span aria-hidden="true">{icon} </span>}{value}</div>
      <div className="l">{label}</div>
    </div>
  );
}

/* ---------- Modal ---------- */

export function Modal({ open, title, children, onClose, actions }: { open: boolean; title: ReactNode; children?: ReactNode; onClose: () => void; actions: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    return () => document.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  // portal ra <body> để không bị header / tab bar che (main có z-index riêng)
  return createPortal(
    <div className="modal-bg" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal glass" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} ref={ref}>
        <h2>{title}</h2>
        {children && <div className="modal-b">{children}</div>}
        <div className="modal-a">{actions}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Skeleton (trạng thái đang tải) ---------- */
export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skel" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skel-row" style={{ width: `${92 - (i % 3) * 14}%` }} />)}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="glass empty-st err" role="alert">
      <div className="ico" aria-hidden="true">⚠️</div>
      <h2>Có lỗi xảy ra</h2>
      <p className="mut">{message}</p>
      {onRetry && <button className="sec" onClick={onRetry}>Thử lại</button>}
    </div>
  );
}

/* ---------- ô tích ---------- */
export function Check({ checked, onChange, label, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; children?: ReactNode }) {
  return (
    <label className={"chk" + (checked ? " on" : "")}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="box" aria-hidden="true">✓</span>
      {children}
    </label>
  );
}

/* ---------- tab lọc (cuộn ngang trên điện thoại) ---------- */
export function Tabs<T extends string>({ items, value, onChange, label }: { items: [T, ReactNode][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map(([k, t]) => (
        <button key={k} role="tab" aria-selected={value === k} className="chip" aria-pressed={value === k} onClick={() => onChange(k)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search">
      <span aria-hidden="true">🔍</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && <button aria-label="Xoá tìm kiếm" onClick={() => onChange("")}>✕</button>}
    </div>
  );
}
