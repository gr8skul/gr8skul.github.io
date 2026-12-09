begin;

create table if not exists public.game_hi_scores (
 id uuid primary key,
 initials text not null check (initials ~ '^[A-Z0-9]{1,8}$'),
 score integer not null check (score between 0 and 2147483647),
 created_at timestamptz not null default clock_timestamp()
);

create table if not exists public.game_hi_score_owners (
 user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.game_hi_scores enable row level security;
alter table public.game_hi_score_owners enable row level security;
revoke all on public.game_hi_scores, public.game_hi_score_owners from public, anon, authenticated;

create or replace function public.game_hi_score_list()
returns table (id uuid, initials text, score integer)
language sql stable security definer set search_path = ''
as $$
 select s.id, s.initials, s.score
 from public.game_hi_scores s
 order by s.score desc, s.created_at, s.id
 limit 20;
$$;

create or replace function public.game_hi_score_submit(p_id uuid, p_initials text, p_score integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(193824611, 20);

 insert into public.game_hi_scores(id, initials, score)
 values(p_id, upper(btrim(p_initials)), p_score)
 on conflict (id) do nothing;

 delete from public.game_hi_scores as scores
 where scores.id in (
  select s.id from public.game_hi_scores s
  order by s.score desc, s.created_at, s.id offset 20
 );

 return exists(select 1 from public.game_hi_scores s where s.id = p_id);
end;
$$;

create or replace function public.game_hi_score_is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
 select exists(
  select 1 from public.game_hi_score_owners
  where user_id = auth.uid()
 );
$$;

create or replace function public.game_hi_score_moderate(p_id uuid, p_initials text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
 if not public.game_hi_score_is_owner() then
  raise exception 'Owner access required' using errcode = '42501';
 end if;
 perform pg_catalog.pg_advisory_xact_lock(193824611, 20);
 if p_initials is null then
  delete from public.game_hi_scores where id = p_id;
 else
  update public.game_hi_scores set initials = upper(btrim(p_initials)) where id = p_id;
 end if;
end;
$$;

revoke all on function public.game_hi_score_list(), public.game_hi_score_submit(uuid,text,integer),
 public.game_hi_score_is_owner(), public.game_hi_score_moderate(uuid,text)
 from public, anon, authenticated;
grant execute on function public.game_hi_score_list(), public.game_hi_score_submit(uuid,text,integer)
 to anon, authenticated;
grant execute on function public.game_hi_score_is_owner(), public.game_hi_score_moderate(uuid,text)
 to authenticated;

commit;
