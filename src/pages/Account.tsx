import { useEffect, useState, type FormEvent } from "react";
import { AVATARS, updatePassword, updateProfile, useAuth, viError } from "../lib/auth";
import { onSyncStatus, type SyncStatus } from "../lib/sync";
import { PageHeader } from "../components/kit";
import { toast } from "../components/ui";
import { DataSection, SettingsSections } from "../screens/Settings";
import { useTitle } from "../layout/Layout";

export const SYNC_LABEL: Record<SyncStatus, string> = {
  idle: "☁️ Đã đồng bộ",
  saving: "⏳ Đang lưu…",
  offline: "📴 Mất mạng: sẽ đồng bộ khi có mạng",
  error: "⚠️ Chưa đồng bộ được, sẽ thử lại",
};
export function useSyncStatus() {
  const [s, setS] = useState<SyncStatus>("idle");
  useEffect(() => onSyncStatus(setS), []);
  return s;
}

export function AccountPage() {
  useTitle("Tài khoản");
  const { user } = useAuth();
  const sync = useSyncStatus();
  const [name, setName] = useState(user?.displayName ?? "");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ a: "", b: "" });
  const [pwErr, setPwErr] = useState("");
  if (!user) return null;

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return toast("Tên không được để trống.");
    setBusy(true);
    try {
      await updateProfile({ displayName: n.slice(0, 30) });
      toast("Đã lưu tên hiển thị ✓");
    } catch (e2) {
      toast(viError(e2));
    } finally {
      setBusy(false);
    }
  };
  const pick = async (a: string) => {
    try {
      await updateProfile({ avatar: a });
    } catch (e) {
      toast(viError(e));
    }
  };
  const savePw = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.a.length < 8) return setPwErr("Mật khẩu cần ít nhất 8 ký tự.");
    if (pw.a !== pw.b) return setPwErr("Mật khẩu nhập lại không khớp.");
    setPwErr("");
    setBusy(true);
    try {
      await updatePassword(pw.a);
      setPw({ a: "", b: "" });
      toast("Đã đổi mật khẩu ✓");
    } catch (e2) {
      setPwErr(viError(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap screen narrow">
      <PageHeader title="Tài khoản" sub={<>{user.email} · <span className="sync-s">{SYNC_LABEL[sync]}</span></>} />
      <section className="glass card">
        <h2>Hồ sơ</h2>
        <div className="lbl">Ảnh đại diện</div>
        <div className="avatars" role="radiogroup" aria-label="Chọn ảnh đại diện">
          {AVATARS.map((a) => (
            <button key={a} role="radio" aria-checked={user.avatar === a} className={"av" + (user.avatar === a ? " on" : "")} onClick={() => pick(a)}>{a}</button>
          ))}
        </div>
        <form onSubmit={saveName} className="inline-form">
          <div className="field">
            <label htmlFor="dn">Tên hiển thị</label>
            <input id="dn" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
          </div>
          <button className="sec" disabled={busy || name.trim() === user.displayName}>Lưu tên</button>
        </form>
      </section>
      <section className="glass card">
        <h2>Đổi mật khẩu</h2>
        {user.provider !== "email" && <p className="mut sm">Bạn đang đăng nhập bằng {user.provider === "google" ? "Google" : user.provider}. Đặt mật khẩu ở đây để có thể đăng nhập thêm bằng email.</p>}
        <form onSubmit={savePw}>
          <div className="field"><label htmlFor="p1">Mật khẩu mới (ít nhất 8 ký tự)</label><input id="p1" type="password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} autoComplete="new-password" /></div>
          <div className="field"><label htmlFor="p2">Nhập lại mật khẩu mới</label><input id="p2" type="password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} autoComplete="new-password" /></div>
          {pwErr && <p className="form-err" role="alert">{pwErr}</p>}
          <button className="sec" disabled={busy || !pw.a}>Đổi mật khẩu</button>
        </form>
      </section>
      <SettingsSections />
      <DataSection />
    </div>
  );
}
