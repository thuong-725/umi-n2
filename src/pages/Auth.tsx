import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { googleEnabled } from "../lib/supabase";
import { sendReset, signIn, signInWithGoogle, signUp, updatePassword, useAuth, viError } from "../lib/auth";
import { Blossom } from "../components/Logo";
import { EmptyState, Skeleton } from "../components/kit";
import { toast } from "../components/ui";
import { useTitle } from "../layout/Layout";

const fromOf = (state: unknown) => {
  const f = (state as { from?: string } | null)?.from;
  return f && f.startsWith("/") && !/^\/(dang-nhap|dang-ky|quen-mat-khau|dat-lai-mat-khau)/.test(f) ? f : "/";
};
const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

function AuthCard({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <div className="wrap screen auth">
      <div className="glass auth-card">
        <div className="auth-h">
          <Blossom size={40} />
          <h1>{title}</h1>
          {sub && <p className="mut">{sub}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

function NotConfigured({ title }: { title: string }) {
  return (
    <AuthCard title={title}>
      <EmptyState icon="🔧" title="Chưa bật đăng nhập">
        <p>Umi chưa được kết nối với Supabase nên hiện chỉ dùng được chế độ khách (tiến độ lưu trên máy này). Làm theo hướng dẫn trong README.md, mục “Cài Supabase”, để bật đăng nhập.</p>
        <p><Link className="btn go" to="/">Về trang chủ</Link></p>
      </EmptyState>
    </AuthCard>
  );
}

function Field({ label, error, ...rest }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = "f-" + label.replace(/\s+/g, "-");
  return (
    <div className={"field" + (error ? " bad" : "")}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={!!error} aria-describedby={error ? id + "-e" : undefined} {...rest} />
      {error && <span className="ferr" id={id + "-e"}>{error}</span>}
    </div>
  );
}

function PasswordField({ label, value, onChange, error, auto }: { label: string; value: string; onChange: (v: string) => void; error?: string; auto: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw">
      <Field label={label} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} error={error} autoComplete={auto} />
      <button type="button" className="pw-t" onClick={() => setShow((s) => !s)} aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>{show ? "🙈" : "👁"}</button>
    </div>
  );
}

function GoogleBtn({ back }: { back: string }) {
  const [busy, setBusy] = useState(false);
  if (!googleEnabled) return null;
  return (
    <>
      <div className="or"><span>hoặc</span></div>
      <button
        type="button"
        className="sec google"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogle(back);
          } catch (e) {
            toast(viError(e));
            setBusy(false);
          }
        }}
      >
        <span aria-hidden="true" className="g-logo">G</span> Đăng nhập bằng Google
      </button>
    </>
  );
}

/* ---------- /dang-nhap ---------- */
export function LoginPage() {
  useTitle("Đăng nhập");
  const { user, configured, loading } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const back = fromOf(loc.state);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!configured) return <NotConfigured title="Đăng nhập" />;
  if (loading) return <AuthCard title="Đăng nhập"><Skeleton rows={3} /></AuthCard>;
  if (user) return <Navigate to={back} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!emailOk(email)) return setErr("Email không hợp lệ.");
    if (!pw) return setErr("Hãy nhập mật khẩu.");
    setErr("");
    setBusy(true);
    try {
      await signIn(email.trim(), pw);
      toast("Đăng nhập thành công 🌸");
      nav(back, { replace: true });
    } catch (e2) {
      setErr(viError(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthCard title="Đăng nhập" sub="Lưu tiến độ học trên mọi thiết bị.">
      {sp.get("xac-nhan") && <p className="notice ok-n">Email đã được xác nhận. Bây giờ bạn có thể đăng nhập.</p>}
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
        <PasswordField label="Mật khẩu" value={pw} onChange={setPw} auto="current-password" />
        <div className="auth-row"><Link to="/quen-mat-khau">Quên mật khẩu?</Link></div>
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="go full" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </form>
      <GoogleBtn back={back} />
      <p className="auth-alt">Chưa có tài khoản? <Link to="/dang-ky" state={loc.state}>Đăng ký</Link></p>
    </AuthCard>
  );
}

/* ---------- /dang-ky ---------- */
export function RegisterPage() {
  useTitle("Đăng ký");
  const { user, configured, loading } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const back = fromOf(loc.state);
  const [f, setF] = useState({ email: "", name: "", pw: "", pw2: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (!configured) return <NotConfigured title="Đăng ký" />;
  if (loading) return <AuthCard title="Đăng ký"><Skeleton rows={4} /></AuthCard>;
  if (user && !sent) return <Navigate to={back} replace />;
  if (sent)
    return (
      <AuthCard title="Kiểm tra email của bạn 📬">
        <p>Umi đã gửi link xác nhận tới <b>{f.email}</b>. Mở email và bấm vào link để kích hoạt tài khoản, sau đó đăng nhập.</p>
        <p className="mut sm">Không thấy email? Xem thử mục Thư rác / Quảng cáo.</p>
        <Link className="btn go full" to="/dang-nhap" state={loc.state}>Tới trang đăng nhập</Link>
      </AuthCard>
    );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n: Record<string, string> = {};
    if (!emailOk(f.email)) n.email = "Email không hợp lệ.";
    if (!f.name.trim()) n.name = "Hãy nhập tên hiển thị.";
    else if (f.name.trim().length > 30) n.name = "Tên tối đa 30 ký tự.";
    if (f.pw.length < 8) n.pw = "Mật khẩu cần ít nhất 8 ký tự.";
    if (f.pw2 !== f.pw) n.pw2 = "Mật khẩu nhập lại không khớp.";
    setErrs(n);
    if (Object.keys(n).length) return;
    setErr("");
    setBusy(true);
    try {
      const r = await signUp(f.email.trim(), f.pw, f.name.trim());
      if (r.needsConfirm) setSent(true);
      else {
        toast("Tạo tài khoản thành công 🌸");
        nav(back, { replace: true });
      }
    } catch (e2) {
      setErr(viError(e2));
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <AuthCard title="Đăng ký" sub="Miễn phí. Tiến độ học sẽ được lưu trên mọi thiết bị.">
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" value={f.email} onChange={set("email")} error={errs.email} autoComplete="email" inputMode="email" />
        <Field label="Tên hiển thị" value={f.name} onChange={set("name")} error={errs.name} autoComplete="nickname" maxLength={30} />
        <PasswordField label="Mật khẩu (ít nhất 8 ký tự)" value={f.pw} onChange={(v) => setF({ ...f, pw: v })} error={errs.pw} auto="new-password" />
        <PasswordField label="Nhập lại mật khẩu" value={f.pw2} onChange={(v) => setF({ ...f, pw2: v })} error={errs.pw2} auto="new-password" />
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="go full" disabled={busy}>{busy ? "Đang tạo tài khoản…" : "Đăng ký"}</button>
      </form>
      <GoogleBtn back={back} />
      <p className="auth-alt">Đã có tài khoản? <Link to="/dang-nhap" state={loc.state}>Đăng nhập</Link></p>
    </AuthCard>
  );
}

/* ---------- /quen-mat-khau ---------- */
export function ForgotPage() {
  useTitle("Quên mật khẩu");
  const { configured } = useAuth();
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  if (!configured) return <NotConfigured title="Quên mật khẩu" />;
  if (sent)
    return (
      <AuthCard title="Đã gửi email 📬">
        <p>Nếu <b>{email}</b> đã đăng ký, bạn sẽ nhận được link đặt lại mật khẩu trong vài phút. Bấm vào link đó để đặt mật khẩu mới.</p>
        <Link className="btn sec full" to="/dang-nhap">Về trang đăng nhập</Link>
      </AuthCard>
    );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!emailOk(email)) return setErr("Email không hợp lệ.");
    setErr("");
    setBusy(true);
    try {
      await sendReset(email.trim());
      setSent(true);
    } catch (e2) {
      setErr(viError(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthCard title="Quên mật khẩu" sub="Nhập email đã đăng ký, Umi sẽ gửi link để đặt mật khẩu mới.">
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="go full" disabled={busy}>{busy ? "Đang gửi…" : "Gửi link đặt lại"}</button>
      </form>
      <p className="auth-alt"><Link to="/dang-nhap">← Quay lại đăng nhập</Link></p>
    </AuthCard>
  );
}

/* ---------- /dat-lai-mat-khau ---------- */
export function ResetPage() {
  useTitle("Đặt lại mật khẩu");
  const { user, configured, loading } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(true);
  // chờ Supabase đọc mã trong link email
  useEffect(() => {
    const t = setTimeout(() => setWait(false), 2500);
    return () => clearTimeout(t);
  }, []);
  if (!configured) return <NotConfigured title="Đặt lại mật khẩu" />;
  if (loading || (!user && wait)) return <AuthCard title="Đặt lại mật khẩu"><Skeleton rows={3} /></AuthCard>;
  if (!user)
    return (
      <AuthCard title="Link đã hết hạn">
        <p>Link đặt lại mật khẩu không còn hiệu lực hoặc đã được dùng. Hãy yêu cầu link mới.</p>
        <Link className="btn go full" to="/quen-mat-khau">Gửi lại link</Link>
      </AuthCard>
    );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setErr("Mật khẩu cần ít nhất 8 ký tự.");
    if (pw !== pw2) return setErr("Mật khẩu nhập lại không khớp.");
    setErr("");
    setBusy(true);
    try {
      await updatePassword(pw);
      toast("Đã đổi mật khẩu ✓");
      nav("/", { replace: true });
    } catch (e2) {
      setErr(viError(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthCard title="Đặt mật khẩu mới" sub={`Tài khoản: ${user.email}`}>
      <form onSubmit={submit} noValidate>
        <PasswordField label="Mật khẩu mới (ít nhất 8 ký tự)" value={pw} onChange={setPw} auto="new-password" />
        <PasswordField label="Nhập lại mật khẩu mới" value={pw2} onChange={setPw2} auto="new-password" />
        {err && <p className="form-err" role="alert">{err}</p>}
        <button className="go full" disabled={busy}>{busy ? "Đang lưu…" : "Lưu mật khẩu mới"}</button>
      </form>
    </AuthCard>
  );
}

/** Trang cần đăng nhập: chuyển sang Đăng nhập, xong quay lại đúng trang. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, configured } = useAuth();
  const loc = useLocation();
  if (!configured) return <NotConfigured title="Cần đăng nhập" />;
  if (loading) return <div className="wrap screen"><Skeleton rows={6} /></div>;
  if (!user) return <Navigate to="/dang-nhap" replace state={{ from: loc.pathname + loc.search }} />;
  return <>{children}</>;
}
