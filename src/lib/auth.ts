import { useSyncExternalStore } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { mergeProgress } from "./merge";
import { LocalStore, getBackend, getProgress, replaceProgress, useBackend } from "./progressStore";
import { emptyProgress, hasProgress, loadProgress, ls, saveProgress } from "./storage";
import { getSupabase, supabaseConfigured } from "./supabase";
import { SupabaseStore, cacheKey } from "./sync";

export type User = { id: string; email: string; displayName: string; avatar: string; provider: string };
type AuthState = {
  user: User | null;
  /** đang kiểm tra phiên đăng nhập lúc mở app */
  loading: boolean;
  configured: boolean;
  /** hỏi gộp tiến độ khách vào tài khoản */
  askMerge: boolean;
  /** vừa bấm link đặt lại mật khẩu trong email */
  recovery: boolean;
};

let st: AuthState = { user: null, loading: supabaseConfigured, configured: supabaseConfigured, askMerge: false, recovery: false };
const listeners = new Set<() => void>();
function setAuth(patch: Partial<AuthState>) {
  st = { ...st, ...patch };
  listeners.forEach((l) => l());
}
export const getAuth = () => st;
export const useAuth = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => st,
  );

export const AVATARS = ["🌸", "🌊", "🐱", "🦊", "🐼", "🐰", "🐧", "🍵", "🗻", "🎐"];
const mergeAskedKey = (uid: string) => `umi-merge-asked-${uid}`;

/* ---------- thông báo lỗi tiếng Việt ---------- */
export function viError(e: unknown): string {
  const err = e as { message?: string; code?: string; status?: number } | null;
  const m = (err?.message ?? String(e)).toLowerCase();
  const code = err?.code ?? "";
  if (m.includes("failed to fetch") || m.includes("network")) return "Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.";
  if (code === "invalid_credentials" || m.includes("invalid login credentials")) return "Email hoặc mật khẩu không đúng.";
  if (code === "email_not_confirmed" || m.includes("email not confirmed")) return "Bạn chưa xác nhận email. Hãy mở hộp thư và bấm vào link xác nhận.";
  if (code === "user_already_exists" || m.includes("already registered")) return "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng “Quên mật khẩu”.";
  if (code === "weak_password" || m.includes("password should be")) return "Mật khẩu quá yếu. Hãy dùng ít nhất 8 ký tự, có cả chữ và số.";
  if (code === "same_password" || m.includes("different from the old")) return "Mật khẩu mới phải khác mật khẩu cũ.";
  if (code.includes("rate_limit") || m.includes("rate limit") || err?.status === 429) return "Bạn thao tác quá nhiều lần. Hãy đợi vài phút rồi thử lại.";
  if (m.includes("provider is not enabled")) return "Đăng nhập bằng Google chưa được bật trên máy chủ.";
  if (m.includes("invalid email") || code === "email_address_invalid") return "Email không hợp lệ.";
  if (code === "signup_disabled") return "Hiện chưa cho phép đăng ký tài khoản mới.";
  if (m.includes("session") && m.includes("missing")) return "Phiên đăng nhập đã hết hạn. Hãy mở lại link trong email.";
  return "Có lỗi xảy ra. Hãy thử lại sau ít phút.";
}

/* ---------- phiên đăng nhập ---------- */
let sbClient: SupabaseClient | null = null;
let currentUid: string | null = null;
let seq = 0;

async function sb(): Promise<SupabaseClient> {
  const p = getSupabase();
  if (!p) throw new Error("Chưa cấu hình Supabase");
  return (sbClient ??= await p);
}

async function loadProfile(uid: string, fallback: User) {
  try {
    const { data } = await (await sb()).from("profiles").select("display_name, avatar").eq("id", uid).maybeSingle();
    if (data && currentUid === uid) setAuth({ user: { ...fallback, displayName: data.display_name || fallback.displayName, avatar: data.avatar || fallback.avatar } });
  } catch {
    /* giữ tên tạm */
  }
}

async function handleSession(session: Session | null) {
  const my = ++seq;
  const uid = session?.user.id ?? null;
  if (uid === currentUid) {
    setAuth({ loading: false });
    return;
  }
  // rời tài khoản cũ
  const old = getBackend();
  if (old instanceof SupabaseStore) {
    await old.flush().catch(() => {});
    old.dispose();
  }
  currentUid = uid;
  if (!uid || !session) {
    const local = new LocalStore();
    useBackend(local, local.load());
    setAuth({ user: null, loading: false, askMerge: false });
    return;
  }
  const u = session.user;
  const meta = (u.user_metadata ?? {}) as Record<string, string>;
  const user: User = {
    id: uid,
    email: u.email ?? "",
    displayName: meta.display_name || meta.full_name || (u.email ?? "").split("@")[0],
    avatar: meta.avatar || "🌸",
    provider: (u.app_metadata?.provider as string) ?? "email",
  };
  const store = new SupabaseStore(await sb(), uid);
  // hiện ngay bản sao trên máy, rồi tải bản mới nhất từ Supabase
  useBackend(store, loadProgress(ls(), cacheKey(uid)));
  setAuth({ user, loading: false });
  void loadProfile(uid, user);
  try {
    const remote = await store.load();
    if (my !== seq) return;
    replaceProgress(remote, {});
  } catch {
    /* mất mạng: dùng bản sao trên máy */
  }
  const guest = loadProgress();
  if (hasProgress(guest) && !ls()?.getItem(mergeAskedKey(uid))) setAuth({ askMerge: true });
  void store.flush();
}

let started = false;
/** Gọi một lần khi mở app. */
export async function initAuth() {
  if (started || !supabaseConfigured) return;
  started = true;
  try {
    const c = await sb();
    c.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setAuth({ recovery: true });
      // tránh gọi Supabase trong callback (khuyến nghị của supabase-js)
      setTimeout(() => void handleSession(session), 0);
    });
    const { data } = await c.auth.getSession();
    await handleSession(data.session);
  } catch {
    setAuth({ loading: false });
  }
}

/* ---------- gộp tiến độ khách ---------- */
export function answerMerge(accept: boolean) {
  const uid = currentUid;
  if (!uid) return;
  if (accept) {
    const guest = loadProgress();
    replaceProgress(mergeProgress(getProgress(), guest), { all: true });
    // đã chuyển vào tài khoản: xoá tiến độ khách (giữ cài đặt) để không gộp hai lần
    saveProgress({ ...emptyProgress(), settings: guest.settings });
  }
  ls()?.setItem(mergeAskedKey(uid), accept ? "merged" : "declined");
  setAuth({ askMerge: false });
}

/* ---------- thao tác tài khoản ---------- */
const origin = () => location.origin;

export async function signUp(email: string, password: string, displayName: string) {
  const { data, error } = await (await sb()).auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName }, emailRedirectTo: `${origin()}/dang-nhap?xac-nhan=1` },
  });
  if (error) throw error;
  // Supabase trả identities rỗng khi email đã tồn tại (để không lộ thông tin)
  if (data.user && data.user.identities?.length === 0) throw Object.assign(new Error("already registered"), { code: "user_already_exists" });
  return { needsConfirm: !data.session };
}

export async function signIn(email: string, password: string) {
  const { error } = await (await sb()).auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signInWithGoogle(back: string) {
  const { error } = await (await sb()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin()}${back}` } });
  if (error) throw error;
}

export async function signOut() {
  const b = getBackend();
  if (b instanceof SupabaseStore) await b.flush().catch(() => {});
  await (await sb()).auth.signOut();
}

export async function sendReset(email: string) {
  const { error } = await (await sb()).auth.resetPasswordForEmail(email, { redirectTo: `${origin()}/dat-lai-mat-khau` });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await (await sb()).auth.updateUser({ password });
  if (error) throw error;
  setAuth({ recovery: false });
}

export async function updateProfile(patch: { displayName?: string; avatar?: string }) {
  const u = st.user;
  if (!u) return;
  const row: Record<string, string> = {};
  if (patch.displayName !== undefined) row.display_name = patch.displayName;
  if (patch.avatar !== undefined) row.avatar = patch.avatar;
  const { error } = await (await sb()).from("profiles").upsert({ id: u.id, ...row });
  if (error) throw error;
  setAuth({ user: { ...u, ...patch } });
}
