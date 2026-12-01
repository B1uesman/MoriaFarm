-- Мория: Ферма Трима — общее состояние игры
-- Одна строка id = 'main' на весь инстанс. Доступ только для authenticated.

create table if not exists public.game_state (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

comment on table public.game_state is 'Единое состояние игры для всех участников';
comment on column public.game_state.payload is 'Полный GameData без UI-полей';
comment on column public.game_state.revision is 'Оптимистическая блокировка записи';

alter table public.game_state enable row level security;

drop policy if exists game_state_read on public.game_state;
create policy game_state_read on public.game_state
  for select to authenticated
  using (true);

drop policy if exists game_state_insert on public.game_state;
create policy game_state_insert on public.game_state
  for insert to authenticated
  with check (true);

drop policy if exists game_state_write on public.game_state;
create policy game_state_write on public.game_state
  for update to authenticated
  using (true)
  with check (true);

grant select, insert, update on public.game_state to authenticated;

create or replace function public.touch_game_state()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists game_state_touch on public.game_state;
create trigger game_state_touch
  before update on public.game_state
  for each row
  execute function public.touch_game_state();

-- Строка-сид. payload = {} намеренно: фронтенд нормализует его дефолтами,
-- поэтому миграции не нужно обновлять при изменении модели данных.
insert into public.game_state (id, payload, revision)
values ('main', '{}'::jsonb, 1)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'game_state'
  ) then
    alter publication supabase_realtime add table public.game_state;
  end if;
end;
$$;
