import type { SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Đã điền khoá Supabase chưa. Chưa thì app chạy ở chế độ khách. */
export const supabaseConfigured = !!(url && key && /^https?:\/\//.test(url));
export const googleEnabled = import.meta.env.VITE_ENABLE_GOOGLE === "true";

let client: Promise<SupabaseClient> | null = null;

/** Nạp thư viện Supabase khi cần (khách không phải tải). */
export function getSupabase(): Promise<SupabaseClient> | null {
  if (!supabaseConfigured) return null;
  client ??= import("@supabase/supabase-js").then((m) =>
    m.createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }),
  );
  return client;
}
