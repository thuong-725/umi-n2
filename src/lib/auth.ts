import { useSyncExternalStore } from "react";

/** Người dùng đã đăng nhập. Giai đoạn 6 sẽ nối với Supabase; hiện mọi người đều là khách. */
export type User = { id: string; email: string; displayName: string; avatar: string };
type AuthState = { user: User | null; loading: boolean };

let st: AuthState = { user: null, loading: false };
const ls = new Set<() => void>();
export function setAuth(next: AuthState) {
  st = next;
  ls.forEach((l) => l());
}
export const useAuth = () =>
  useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => st,
  );
