-- ============================================================
--  Котики 2048 — рейтинг игроков (Supabase / Postgres)
--  Вставьте этот файл в Supabase → SQL Editor → Run.
-- ============================================================

-- 1. таблица результатов: одна строка на игрока и режим поля
create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  cid        text not null,                                   -- случайный id устройства
  name       text not null check (char_length(name) between 1 and 16),
  mode       smallint not null check (mode in (4, 5)),        -- 4 = поле 4×4, 5 = поле 5×5
  score      integer not null check (score between 0 and 5000000),
  tile       integer not null default 0,                      -- лучшая плитка
  moves      integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (cid, mode)                                          -- вторая партия обновляет первую
);

create index if not exists scores_board_idx on public.scores (mode, score desc);

-- 2. политики доступа
alter table public.scores enable row level security;

drop policy if exists "scores read"   on public.scores;
drop policy if exists "scores insert" on public.scores;
drop policy if exists "scores update" on public.scores;

create policy "scores read"   on public.scores for select using (true);
create policy "scores insert" on public.scores for insert with check (true);
create policy "scores update" on public.scores for update using (true) with check (true);
-- политики удаления нет: стереть чужие результаты через ключ из игры нельзя

grant select, insert, update on public.scores to anon;

-- 3. защита от потери рекорда: если с другого устройства придёт результат хуже,
--    в базе остаётся прежний, более высокий
create or replace function public.scores_keep_best() returns trigger
language plpgsql as $$
begin
  if tg_op = 'update' then
    if new.score < old.score then
      new.score := old.score;
      new.tile  := old.tile;
      new.moves := old.moves;
    end if;
    new.updated_at := now();
  end if;
  return new;
end $$;

drop trigger if exists scores_keep_best on public.scores;
create trigger scores_keep_best before update on public.scores
for each row execute function public.scores_keep_best();

-- ============================================================
--  Проверка после запуска:
--    select * from public.scores order by score desc limit 10;
--  Удалить оскорбительное имя можно вручную:
--    delete from public.scores where id = 123;
-- ============================================================
