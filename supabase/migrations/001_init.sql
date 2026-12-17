-- Umi · khởi tạo cơ sở dữ liệu
-- Chạy file này trong Supabase: SQL Editor → New query → dán toàn bộ → Run.

-- ---------- bảng ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar text not null default '🌸',
  created_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  meaning_lang text not null default 'vi' check (meaning_lang in ('vi', 'en', 'zh')),
  tts_rate numeric not null default 0.85 check (tts_rate in (0.7, 0.85, 1)),
  auto_speak boolean not null default false,
  theme text not null default 'auto' check (theme in ('auto', 'light', 'dark')),
  -- hiệu ứng nền: hoa anh đào / tuyết / kim tuyến (thêm so với yêu cầu gốc)
  effect text not null default 'sakura',
  updated_at timestamptz not null default now()
);

create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id integer not null,
  done boolean not null default false,
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- word_id là id từ vựng (w0011) hoặc mẫu ngữ pháp (g001)
create table if not exists public.word_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  word_id text not null,
  known boolean not null default false,
  leitner_box smallint not null default 0 check (leitner_box between 0 and 5),
  due_date date,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  weak_score integer not null default 0,
  last_seen timestamptz,
  primary key (user_id, word_id)
);
create index if not exists word_progress_due on public.word_progress (user_id, due_date);

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null,
  title text not null default '',
  lesson_ids integer[] not null default '{}',
  total integer not null default 0,
  correct integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz not null default now(),
  wrong_word_ids text[] not null default '{}',
  -- điểm theo từng dạng câu, ví dụ {"mean":{"c":3,"t":5}}
  by_type jsonb not null default '{}'::jsonb
);
create index if not exists practice_sessions_user on public.practice_sessions (user_id, finished_at desc);

create table if not exists public.study_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  reviewed_count integer not null default 0,
  primary key (user_id, day)
);

-- ---------- Row Level Security: mỗi người chỉ thấy dữ liệu của mình ----------
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.word_progress enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.study_days enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own lessons" on public.lesson_progress;
create policy "own lessons" on public.lesson_progress
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own words" on public.word_progress;
create policy "own words" on public.word_progress
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own sessions" on public.practice_sessions;
create policy "own sessions" on public.practice_sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own days" on public.study_days;
create policy "own days" on public.study_days
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on
  public.profiles, public.user_settings, public.lesson_progress,
  public.word_progress, public.practice_sessions, public.study_days
to authenticated;

-- ---------- tự tạo hồ sơ + cài đặt khi có người đăng ký ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''),
             nullif(new.raw_user_meta_data ->> 'full_name', ''),
             split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
