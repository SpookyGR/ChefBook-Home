-- ChefBook private per-user recipe sync schema.
-- Run in Supabase SQL Editor only after creating your own project.
create table if not exists public.recipes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);
create index if not exists recipes_user_updated_idx on public.recipes(user_id, updated_at desc);
alter table public.recipes enable row level security;
drop policy if exists "Users can read their own recipes" on public.recipes;
create policy "Users can read their own recipes" on public.recipes for select using (auth.uid() = user_id);
drop policy if exists "Users can insert their own recipes" on public.recipes;
create policy "Users can insert their own recipes" on public.recipes for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own recipes" on public.recipes;
create policy "Users can update their own recipes" on public.recipes for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own recipes" on public.recipes;
create policy "Users can delete their own recipes" on public.recipes for delete using (auth.uid() = user_id);
