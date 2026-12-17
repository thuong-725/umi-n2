import type { ReactNode } from "react";
import { Link } from "react-router-dom";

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

export function EmptyState({ icon = "🌸", title, children }: { icon?: string; title: ReactNode; children?: ReactNode }) {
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
