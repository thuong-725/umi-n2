import type { SupabaseClient } from "@supabase/supabase-js";
import { getProgress, type Backend, type Change } from "./progressStore";
import { emptyProgress, loadProgress, ls, saveProgress, type Progress, type Session } from "./storage";
import { addDays, dayKey } from "./util";

export const cacheKey = (uid: string) => `umi-cache-${uid}`;
const queueKey = (uid: string) => `umi-queue-${uid}`;

type Queue = { items: string[]; lessons: string[]; settings: boolean; days: string[]; sessions: string[]; all: boolean };
const emptyQueue = (): Queue => ({ items: [], lessons: [], settings: false, days: [], sessions: [], all: false });
const uniq = (a: string[]) => [...new Set(a)];

export type SyncStatus = "idle" | "saving" | "offline" | "error";
let status: SyncStatus = "idle";
const statusListeners = new Set<(s: SyncStatus) => void>();
export const onSyncStatus = (f: (s: SyncStatus) => void) => {
  statusListeners.add(f);
  f(status);
  return () => {
    statusListeners.delete(f);
  };
};
const setStatus = (s: SyncStatus) => {
  status = s;
  statusListeners.forEach((f) => f(s));
};

/** Đọc hết một bảng (Supabase trả tối đa 1000 dòng mỗi lần). */
async function selectAll<T>(sb: SupabaseClient, table: string, uid: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select("*").eq("user_id", uid).range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

type WordRow = { word_id: string; known: boolean; leitner_box: number; due_date: string | null; correct_count: number; wrong_count: number; weak_score: number; last_seen: string | null };
type LessonRow = { lesson_id: number; done: boolean; done_at: string | null };
type DayRow = { day: string; reviewed_count: number };
type SessionRow = { id: string; mode: string; title: string; lesson_ids: number[]; total: number; correct: number; started_at: string; finished_at: string; wrong_word_ids: string[]; by_type: Session["byType"] };
type SettingsRow = { meaning_lang: string; tts_rate: number; auto_speak: boolean; theme: string; effect: string };

/** Dữ liệu từ Supabase → tiến độ trong app. */
export function rowsToProgress(rows: { words: WordRow[]; lessons: LessonRow[]; days: DayRow[]; sessions: SessionRow[]; settings: SettingsRow | null }, base = emptyProgress()): Progress {
  const p: Progress = { ...base, weak: {}, known: {}, done: {}, doneAt: {}, boxes: {}, days: {}, stats: {}, sessions: [] };
  for (const r of rows.words) {
    if (r.known) p.known[r.word_id] = 1;
    if (r.leitner_box > 0 && r.due_date) p.boxes[r.word_id] = { box: r.leitner_box, due: r.due_date };
    if (r.weak_score > 0) p.weak[r.word_id] = r.weak_score;
    if (r.correct_count || r.wrong_count) p.stats[r.word_id] = { c: r.correct_count, w: r.wrong_count, last: r.last_seen ?? new Date(0).toISOString() };
  }
  for (const r of rows.lessons) {
    p.done[r.lesson_id] = r.done;
    if (r.done_at) p.doneAt[r.lesson_id] = r.done_at;
  }
  for (const r of rows.days) p.days[r.day] = r.reviewed_count;
  p.sessions = rows.sessions
    .map((r) => ({ id: r.id, mode: r.mode, title: r.title, lessonIds: r.lesson_ids ?? [], total: r.total, correct: r.correct, startedAt: r.started_at, finishedAt: r.finished_at, wrongIds: r.wrong_word_ids ?? [], byType: r.by_type ?? {} }))
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  if (rows.settings) {
    const s = rows.settings;
    p.settings = {
      ...p.settings,
      lang: (["vi", "en", "zh"].includes(s.meaning_lang) ? s.meaning_lang : "vi") as Progress["settings"]["lang"],
      rate: ([0.7, 0.85, 1].includes(Number(s.tts_rate)) ? Number(s.tts_rate) : 0.85) as Progress["settings"]["rate"],
      autoRead: !!s.auto_speak,
      theme: (["auto", "light", "dark"].includes(s.theme) ? s.theme : "auto") as Progress["settings"]["theme"],
      effect: (["sakura", "snow", "glitter", "snowGlitter", "off"].includes(s.effect) ? s.effect : "sakura") as Progress["settings"]["effect"],
    };
  }
  return p;
}

/**
 * SupabaseStore: lưu bản sao trên máy ngay lập tức, gom các thay đổi và gửi lên Supabase sau ~2,5 giây.
 * Mất mạng thì hàng đợi được giữ trong localStorage và gửi lại khi có mạng.
 */
export class SupabaseStore implements Backend {
  readonly kind = "remote" as const;
  private q: Queue;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private flushing: Promise<void> | null = null;
  private disposed = false;

  constructor(private sb: SupabaseClient, readonly uid: string) {
    let q = emptyQueue();
    try {
      q = { ...q, ...JSON.parse(ls()?.getItem(queueKey(uid)) ?? "{}") };
    } catch {
      /* hàng đợi hỏng */
    }
    this.q = q;
    addEventListener("online", this.onOnline);
  }

  private onOnline = () => this.schedule(300);

  dispose() {
    this.disposed = true;
    removeEventListener("online", this.onOnline);
    if (this.timer) clearTimeout(this.timer);
  }

  get pending() {
    const q = this.q;
    return q.all || q.settings || q.items.length + q.lessons.length + q.days.length + q.sessions.length > 0;
  }

  private persistQueue() {
    try {
      ls()?.setItem(queueKey(this.uid), JSON.stringify(this.q));
    } catch {
      /* bỏ qua */
    }
  }

  save(p: Progress, c: Change) {
    saveProgress(p, ls(), cacheKey(this.uid));
    const q = this.q;
    if (c.items) q.items = uniq([...q.items, ...c.items]);
    if (c.lessons) q.lessons = uniq([...q.lessons, ...c.lessons]);
    if (c.days) q.days = uniq([...q.days, ...c.days]);
    if (c.sessions) q.sessions = uniq([...q.sessions, ...c.sessions]);
    if (c.settings) q.settings = true;
    if (c.all) q.all = true;
    if (!this.pending) return;
    this.persistQueue();
    this.schedule(2500);
  }

  schedule(ms: number) {
    if (this.disposed) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  /** Gửi các thay đổi đang chờ lên Supabase. */
  async flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    if (!this.pending) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("offline");
      return;
    }
    const q = this.q;
    this.q = emptyQueue();
    const p = getProgress();
    const uid = this.uid;
    const run = async () => {
      setStatus("saving");
      const items = q.all ? uniq([...Object.keys(p.stats), ...Object.keys(p.boxes), ...Object.keys(p.known), ...Object.keys(p.weak)]) : q.items;
      const lessons = q.all ? Object.keys(p.done) : q.lessons;
      const days = q.all ? Object.keys(p.days) : q.days;
      const sessions = q.all ? p.sessions.map((s) => s.id) : q.sessions;
      const now = new Date().toISOString();
      const chunks = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / 500) }, (_, i) => a.slice(i * 500, i * 500 + 500));

      const wordRows = items.map((id) => ({
        user_id: uid,
        word_id: id,
        known: !!p.known[id],
        leitner_box: p.boxes[id]?.box ?? 0,
        due_date: p.boxes[id]?.due ?? null,
        correct_count: p.stats[id]?.c ?? 0,
        wrong_count: p.stats[id]?.w ?? 0,
        weak_score: p.weak[id] ?? 0,
        last_seen: p.stats[id]?.last ?? null,
      }));
      for (const c of chunks(wordRows)) {
        const { error } = await this.sb.from("word_progress").upsert(c);
        if (error) throw error;
      }
      if (lessons.length) {
        const { error } = await this.sb.from("lesson_progress").upsert(
          lessons.map((id) => ({ user_id: uid, lesson_id: Number(id), done: !!p.done[id], done_at: p.doneAt[id] ?? null, updated_at: now })),
        );
        if (error) throw error;
      }
      if (days.length) {
        const { error } = await this.sb.from("study_days").upsert(days.map((d) => ({ user_id: uid, day: d, reviewed_count: p.days[d] ?? 0 })));
        if (error) throw error;
      }
      const sRows = sessions
        .map((id) => p.sessions.find((s) => s.id === id))
        .filter((s): s is Session => !!s)
        .map((s) => ({ id: s.id, user_id: uid, mode: s.mode, title: s.title, lesson_ids: s.lessonIds, total: s.total, correct: s.correct, started_at: s.startedAt, finished_at: s.finishedAt, wrong_word_ids: s.wrongIds, by_type: s.byType ?? {} }));
      for (const c of chunks(sRows)) {
        const { error } = await this.sb.from("practice_sessions").upsert(c);
        if (error) throw error;
      }
      if (q.settings || q.all) {
        const s = p.settings;
        const { error } = await this.sb.from("user_settings").upsert({ user_id: uid, meaning_lang: s.lang, tts_rate: s.rate, auto_speak: s.autoRead, theme: s.theme, effect: s.effect, updated_at: now });
        if (error) throw error;
      }
    };
    this.flushing = run()
      .then(() => {
        setStatus(this.pending ? "saving" : "idle");
        this.persistQueue();
      })
      .catch(() => {
        // trả lại hàng đợi để gửi lần sau
        const cur = this.q;
        this.q = {
          items: uniq([...q.items, ...cur.items]),
          lessons: uniq([...q.lessons, ...cur.lessons]),
          days: uniq([...q.days, ...cur.days]),
          sessions: uniq([...q.sessions, ...cur.sessions]),
          settings: q.settings || cur.settings,
          all: q.all || cur.all,
        };
        this.persistQueue();
        setStatus(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "error");
        this.schedule(15000);
      })
      .finally(() => {
        this.flushing = null;
      });
    await this.flushing;
    if (this.pending && status !== "error" && status !== "offline") this.schedule(500);
  }

  /** Tải tiến độ từ Supabase; các thay đổi trên máy chưa kịp gửi được giữ lại. */
  async load(): Promise<Progress> {
    const uid = this.uid;
    const since = addDays(dayKey(), -400);
    const [words, lessons, days, sess, settings] = await Promise.all([
      selectAll<WordRow>(this.sb, "word_progress", uid),
      selectAll<LessonRow>(this.sb, "lesson_progress", uid),
      this.sb.from("study_days").select("*").eq("user_id", uid).gte("day", since),
      this.sb.from("practice_sessions").select("*").eq("user_id", uid).order("finished_at", { ascending: false }).limit(200),
      this.sb.from("user_settings").select("*").eq("user_id", uid).maybeSingle(),
    ]);
    for (const r of [days, sess, settings]) if (r.error) throw r.error;
    const cache = loadProgress(ls(), cacheKey(uid));
    const remote = rowsToProgress({ words, lessons, days: (days.data ?? []) as DayRow[], sessions: (sess.data ?? []) as SessionRow[], settings: settings.data as SettingsRow | null }, cache);
    remote.today = cache.today.day === dayKey() ? cache.today : { day: dayKey(), ids: [] };
    remote.recent = cache.recent;
    if (!settings.data) remote.settings = cache.settings;
    // giữ các thay đổi chưa gửi
    const q = this.q;
    if (q.all) return cache;
    for (const id of q.items) {
      for (const k of ["known", "boxes", "weak", "stats"] as const) {
        const src = cache[k] as Record<string, unknown>, dst = remote[k] as Record<string, unknown>;
        if (id in src) dst[id] = src[id];
        else delete dst[id];
      }
    }
    for (const id of q.lessons) {
      remote.done[id] = cache.done[id];
      if (cache.doneAt[id]) remote.doneAt[id] = cache.doneAt[id];
    }
    for (const d of q.days) remote.days[d] = Math.max(remote.days[d] ?? 0, cache.days[d] ?? 0);
    const have = new Set(remote.sessions.map((s) => s.id));
    remote.sessions = [...remote.sessions, ...cache.sessions.filter((s) => q.sessions.includes(s.id) && !have.has(s.id))];
    if (q.settings) remote.settings = cache.settings;
    return remote;
  }

  /** Xoá toàn bộ tiến độ trên Supabase (giữ hồ sơ và cài đặt). */
  async reset() {
    this.q = emptyQueue();
    this.persistQueue();
    for (const t of ["word_progress", "lesson_progress", "study_days", "practice_sessions"]) {
      const { error } = await this.sb.from(t).delete().eq("user_id", this.uid);
      if (error) throw error;
    }
  }
}
