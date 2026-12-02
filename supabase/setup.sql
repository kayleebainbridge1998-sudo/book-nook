-- Book Nook: Supabase setup
-- Paste this whole file into Supabase → SQL Editor → New query, then press Run.
-- It is safe to run more than once.

-- 1. Books: one row per book, owned by the signed-in person.
create table if not exists public.books (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);
create index if not exists books_user_updated on public.books (user_id, updated_at);

-- 2. Profiles: settings, goals and challenges for each person.
create table if not exists public.profiles (
  id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- Let signed-in people use the tables (Row Level Security below still limits them to their own rows).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.books to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;

-- 3. Row Level Security: each person can only ever see and change their own rows.
alter table public.books    enable row level security;
alter table public.profiles enable row level security;

drop policy if exists "books: own rows" on public.books;
create policy "books: own rows" on public.books
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "profiles: own row" on public.profiles;
create policy "profiles: own row" on public.profiles
  for all to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 4. Cover photos: anyone with the link can view a cover image,
--    but people can only upload, replace or delete files in their own folder.
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true)
on conflict (id) do update set public = true;

drop policy if exists "covers: upload own" on storage.objects;
create policy "covers: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "covers: update own" on storage.objects;
create policy "covers: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "covers: delete own" on storage.objects;
create policy "covers: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
