-- Run once in Supabase: SQL Editor > New query > paste > Run
-- Tables are prefixed wm_ so they never clash with LearnQuest tables if you share one Supabase project.

create table if not exists wm_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  headshot_path text,
  body_path text,
  skin_tone text,
  undertone text,           -- warm | cool | neutral
  season text,              -- e.g. "Deep Autumn"
  flattering_colors jsonb not null default '[]',  -- [{name, hex}]
  avoid_colors jsonb not null default '[]',
  notes text,
  updated_at timestamptz not null default now()
);

create table if not exists wm_wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null,
  name text,
  category text not null default 'shirt',
  primary_color text, primary_hex text,
  secondary_color text, secondary_hex text,
  pattern text default 'solid',
  style text default 'casual',
  created_at timestamptz not null default now()
);
create index if not exists wm_wardrobe_user_idx on wm_wardrobe_items(user_id);

create table if not exists wm_looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null,
  item_ids uuid[] not null default '{}',
  occasion text,
  favorite boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists wm_looks_user_idx on wm_looks(user_id);

alter table wm_profiles enable row level security;
alter table wm_wardrobe_items enable row level security;
alter table wm_looks enable row level security;

create policy "wm own profile" on wm_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "wm own items" on wm_wardrobe_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "wm own looks" on wm_looks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private storage bucket. Each user can only touch files inside their own folder (<user id>/...).
insert into storage.buckets (id, name, public) values ('wardrobematch', 'wardrobematch', false)
on conflict (id) do nothing;

create policy "wm files select" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobematch' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wm files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobematch' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wm files update" on storage.objects for update to authenticated
  using (bucket_id = 'wardrobematch' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wm files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobematch' and (storage.foldername(name))[1] = auth.uid()::text);
