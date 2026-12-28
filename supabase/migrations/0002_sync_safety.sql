-- Мория: Ферма Трима — защита от потери прогресса
-- История снапшотов game_state (страховка/откат) + триггер на каждое обновление.
-- 0001_init.sql не изменяется.

create table if not exists public.game_state_history (
  id bigserial primary key,
  revision bigint not null,
  payload jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.game_state_history is 'Снапшоты game_state перед каждым обновлением (страховка от потери прогресса)';

alter table public.game_state_history enable row level security;

drop policy if exists game_state_history_read on public.game_state_history;
create policy game_state_history_read on public.game_state_history
  for select to authenticated
  using (true);

grant select on public.game_state_history to authenticated;

-- Снимок ПРЕДЫДУЩЕГО состояния перед каждым UPDATE (старую версию можно откатить).
create or replace function public.snapshot_game_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.game_state_history (revision, payload, updated_by)
  values (old.revision, old.payload, old.updated_by);

  -- Ограничиваем размер истории: храним 200 последних снапшотов.
  delete from public.game_state_history
  where id in (
    select id
    from public.game_state_history
    order by id desc
    offset 200
  );

  return null;
end;
$$;

drop trigger if exists game_state_snapshot on public.game_state;
create trigger game_state_snapshot
  after update on public.game_state
  for each row
  execute function public.snapshot_game_state();