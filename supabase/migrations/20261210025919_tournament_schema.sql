-- 복식 대회: 플레이어, 대회, 팀, 경기
-- 읽기는 로그인한 플레이어 모두에게 열고, 쓰기는 권한을 검사하는 함수로만 한다.
-- 권한을 넘어서는(security definer) 함수는 Data API에 노출되지 않는 private 스키마에 둔다.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- 테이블
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
    check (char_length(btrim(display_name)) between 1 and 30),
  created_at timestamptz not null default now()
);

create type public.tournament_stage as enum ('registration', 'group_stage', 'knockout');

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  held_on date not null,
  admin_id uuid not null references public.profiles (id),
  stage public.tournament_stage not null default 'registration',
  group_count integer check (group_count >= 1),
  created_at timestamptz not null default now()
);
create index tournaments_held_on_idx on public.tournaments (held_on);
create index tournaments_admin_id_idx on public.tournaments (admin_id);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  player1_id uuid not null references public.profiles (id),
  player2_id uuid not null references public.profiles (id),
  group_no integer check (group_no >= 1),
  created_at timestamptz not null default now(),
  check (player1_id <> player2_id)
);
create index teams_tournament_id_idx on public.teams (tournament_id);
create index teams_player1_id_idx on public.teams (player1_id);
create index teams_player2_id_idx on public.teams (player2_id);

-- 한 플레이어는 한 대회에서 한 팀에만 속한다.
create table public.team_members (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  player_id uuid not null references public.profiles (id),
  team_id uuid not null references public.teams (id) on delete cascade,
  primary key (tournament_id, player_id)
);
create index team_members_team_id_idx on public.team_members (team_id);
create index team_members_player_id_idx on public.team_members (player_id);

create type public.match_stage as enum ('group', 'knockout');

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  stage public.match_stage not null,
  group_no integer,
  round integer,
  position integer not null,
  team1_id uuid references public.teams (id) on delete cascade,
  team2_id uuid references public.teams (id) on delete cascade,
  score1 integer,
  score2 integer,
  is_bye boolean not null default false,
  created_at timestamptz not null default now(),
  check ((score1 is null) = (score2 is null)),
  check (score1 is null or (score1 >= 0 and score2 >= 0 and score1 <> score2)),
  check ((stage = 'group') = (group_no is not null)),
  check ((stage = 'knockout') = (round is not null))
);
create index matches_tournament_id_idx on public.matches (tournament_id);
create index matches_team1_id_idx on public.matches (team1_id);
create index matches_team2_id_idx on public.matches (team2_id);
create unique index matches_knockout_slot_idx
  on public.matches (tournament_id, round, position)
  where stage = 'knockout';

-- ---------------------------------------------------------------------------
-- RLS: 로그인한 플레이어는 모두 읽을 수 있고, 직접 쓰기는 막는다.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.tournaments enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.matches enable row level security;

create policy "로그인한 플레이어는 프로필을 볼 수 있다" on public.profiles
  for select to authenticated using (true);
create policy "로그인한 플레이어는 대회를 볼 수 있다" on public.tournaments
  for select to authenticated using (true);
create policy "로그인한 플레이어는 팀을 볼 수 있다" on public.teams
  for select to authenticated using (true);
create policy "로그인한 플레이어는 팀 구성원을 볼 수 있다" on public.team_members
  for select to authenticated using (true);
create policy "로그인한 플레이어는 경기를 볼 수 있다" on public.matches
  for select to authenticated using (true);

revoke all on public.profiles, public.tournaments, public.teams,
  public.team_members, public.matches from anon;
revoke insert, update, delete, truncate on public.profiles, public.tournaments,
  public.teams, public.team_members, public.matches from authenticated;
grant select on public.profiles, public.tournaments, public.teams,
  public.team_members, public.matches to authenticated;

-- ---------------------------------------------------------------------------
-- 가입하면 프로필을 만든다.
-- ---------------------------------------------------------------------------

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- 내부 도우미
-- ---------------------------------------------------------------------------

create function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception '로그인이 필요합니다.';
  end if;
  return uid;
end;
$$;

create function private.require_admin(p_tournament_id uuid)
returns public.tournaments
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments;
begin
  select * into t from public.tournaments where id = p_tournament_id for update;
  if not found then
    raise exception '대회를 찾을 수 없습니다.';
  end if;
  if t.admin_id <> private.require_uid() then
    raise exception '대회 관리자만 할 수 있습니다.';
  end if;
  return t;
end;
$$;

create function private.match_winner(m public.matches)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when m.is_bye then m.team1_id
    when m.score1 is null then null
    when m.score1 > m.score2 then m.team1_id
    else m.team2_id
  end;
$$;

-- 본선 경기의 승자를 다음 라운드 자리에 넣는다. 결승이면 아무것도 하지 않는다.
create function private.advance_winner(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.matches;
  winner uuid;
begin
  select * into m from public.matches where id = p_match_id;
  if m.stage <> 'knockout' then
    return;
  end if;
  winner := private.match_winner(m);
  if m.position % 2 = 0 then
    update public.matches set team1_id = winner
    where tournament_id = m.tournament_id and stage = 'knockout'
      and round = m.round + 1 and position = m.position / 2;
  else
    update public.matches set team2_id = winner
    where tournament_id = m.tournament_id and stage = 'knockout'
      and round = m.round + 1 and position = m.position / 2;
  end if;
end;
$$;

create function private.check_score(p_score1 integer, p_score2 integer)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_score1 is null or p_score2 is null or p_score1 < 0 or p_score2 < 0 then
    raise exception '점수는 0 이상의 정수로 입력해 주세요.';
  end if;
  if p_score1 = p_score2 then
    raise exception '두 팀의 점수가 같을 수 없습니다.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 대회 만들기, 팀 신청과 취소
-- ---------------------------------------------------------------------------

create function private.create_tournament(p_name text, p_held_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  new_id uuid;
begin
  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception '대회 이름을 입력해 주세요.';
  end if;
  if p_held_on is null then
    raise exception '대회 날짜를 입력해 주세요.';
  end if;
  insert into public.tournaments (name, held_on, admin_id)
  values (btrim(p_name), p_held_on, uid)
  returning id into new_id;
  return new_id;
end;
$$;

create function private.register_team(p_tournament_id uuid, p_partner_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  t public.tournaments;
  taken_name text;
  new_team uuid;
begin
  select * into t from public.tournaments where id = p_tournament_id for update;
  if not found then
    raise exception '대회를 찾을 수 없습니다.';
  end if;
  if t.stage <> 'registration' then
    raise exception '조편성이 확정되어 신청이 마감되었습니다.';
  end if;
  if p_partner_id is null then
    raise exception '파트너를 골라 주세요.';
  end if;
  if p_partner_id = uid then
    raise exception '자기 자신은 파트너로 고를 수 없습니다.';
  end if;
  if not exists (select 1 from public.profiles where id = p_partner_id) then
    raise exception '파트너를 찾을 수 없습니다.';
  end if;

  select p.display_name into taken_name
  from public.team_members tm
  join public.profiles p on p.id = tm.player_id
  where tm.tournament_id = p_tournament_id
    and tm.player_id in (uid, p_partner_id)
  order by (tm.player_id = uid) desc
  limit 1;
  if taken_name is not null then
    raise exception '%님은 이미 이 대회에 신청한 팀에 속해 있습니다.', taken_name;
  end if;

  insert into public.teams (tournament_id, player1_id, player2_id)
  values (p_tournament_id, uid, p_partner_id)
  returning id into new_team;
  insert into public.team_members (tournament_id, player_id, team_id)
  values (p_tournament_id, uid, new_team), (p_tournament_id, p_partner_id, new_team);
  return new_team;
end;
$$;

create function private.cancel_team(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  tm public.teams;
  t public.tournaments;
begin
  select * into tm from public.teams where id = p_team_id;
  if not found then
    raise exception '팀을 찾을 수 없습니다.';
  end if;
  if uid not in (tm.player1_id, tm.player2_id) then
    raise exception '팀원만 신청을 취소할 수 있습니다.';
  end if;
  select * into t from public.tournaments where id = tm.tournament_id for update;
  if t.stage <> 'registration' then
    raise exception '조편성이 확정된 뒤에는 신청을 취소할 수 없습니다.';
  end if;
  delete from public.teams where id = p_team_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 조편성 확정: 그룹을 저장하고 예선 리그 경기를 만든다.
-- p_assignments: {"<team_id>": <group_no>, ...}
-- ---------------------------------------------------------------------------

create function private.confirm_groups(p_tournament_id uuid, p_assignments jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments := private.require_admin(p_tournament_id);
  team_total integer;
  assigned_total integer;
  group_total integer;
  smallest integer;
  g integer;
  ids uuid[];
  i integer;
  j integer;
  pos integer := 0;
begin
  if t.stage <> 'registration' then
    raise exception '이미 조편성이 확정되었습니다.';
  end if;

  select count(*) into team_total from public.teams where tournament_id = p_tournament_id;
  if team_total < 2 then
    raise exception '조편성을 하려면 두 팀 이상이 필요합니다.';
  end if;

  if p_assignments is null or jsonb_typeof(p_assignments) <> 'object' then
    raise exception '모든 팀을 그룹에 배정해 주세요.';
  end if;

  -- 배정을 먼저 반영하고 결과를 검사한다. 검사에 실패하면 함께 되돌려진다.
  update public.teams tm
  set group_no = (e.value #>> '{}')::integer
  from jsonb_each(p_assignments) e
  where tm.id = (e.key)::uuid and tm.tournament_id = p_tournament_id;
  get diagnostics assigned_total = row_count;

  if assigned_total <> team_total
     or (select count(*) from jsonb_object_keys(p_assignments)) <> team_total then
    raise exception '모든 팀을 그룹에 배정해 주세요.';
  end if;

  select max(group_no), count(distinct group_no) into g, group_total
  from public.teams where tournament_id = p_tournament_id;
  if exists (
    select 1 from public.teams where tournament_id = p_tournament_id and group_no < 1
  ) or g <> group_total then
    raise exception '그룹 번호는 1부터 빈 번호 없이 이어져야 합니다.';
  end if;
  select min(c) into smallest from (
    select count(*) c from public.teams where tournament_id = p_tournament_id group by group_no
  ) s;
  if smallest < 2 then
    raise exception '모든 그룹에 두 팀 이상 있어야 합니다.';
  end if;

  for g in 1..group_total loop
    select array_agg(id order by created_at, id) into ids
    from public.teams where tournament_id = p_tournament_id and group_no = g;
    for i in 1..array_length(ids, 1) loop
      for j in (i + 1)..array_length(ids, 1) loop
        insert into public.matches (tournament_id, stage, group_no, position, team1_id, team2_id)
        values (p_tournament_id, 'group', g, pos, ids[i], ids[j]);
        pos := pos + 1;
      end loop;
    end loop;
  end loop;

  update public.tournaments
  set stage = 'group_stage', group_count = group_total
  where id = p_tournament_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 경기 결과
-- ---------------------------------------------------------------------------

-- 그 경기에 나선 플레이어가 결과를 처음 입력한다.
create function private.submit_result(p_match_id uuid, p_score1 integer, p_score2 integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  m public.matches;
begin
  select * into m from public.matches where id = p_match_id for update;
  if not found then
    raise exception '경기를 찾을 수 없습니다.';
  end if;
  if m.is_bye or m.team1_id is null or m.team2_id is null then
    raise exception '아직 두 팀이 정해지지 않은 경기입니다.';
  end if;
  if not exists (
    select 1 from public.team_members
    where team_id in (m.team1_id, m.team2_id) and player_id = uid
  ) then
    raise exception '이 경기에 나선 플레이어만 결과를 입력할 수 있습니다.';
  end if;
  if m.score1 is not null then
    raise exception '이미 결과가 입력된 경기입니다. 수정은 대회 관리자에게 요청해 주세요.';
  end if;
  perform private.check_score(p_score1, p_score2);

  update public.matches set score1 = p_score1, score2 = p_score2 where id = p_match_id;
  perform private.advance_winner(p_match_id);
end;
$$;

-- 대회 관리자가 결과를 입력하거나 고친다.
create function private.admin_set_result(p_match_id uuid, p_score1 integer, p_score2 integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.matches;
  next_scored boolean;
begin
  select * into m from public.matches where id = p_match_id for update;
  if not found then
    raise exception '경기를 찾을 수 없습니다.';
  end if;
  perform private.require_admin(m.tournament_id);
  if m.is_bye or m.team1_id is null or m.team2_id is null then
    raise exception '아직 두 팀이 정해지지 않은 경기입니다.';
  end if;
  perform private.check_score(p_score1, p_score2);

  if m.stage = 'group' then
    if exists (
      select 1 from public.tournaments where id = m.tournament_id and stage = 'knockout'
    ) then
      raise exception '본선이 시작된 뒤에는 예선 결과를 고칠 수 없습니다.';
    end if;
  else
    select score1 is not null into next_scored
    from public.matches
    where tournament_id = m.tournament_id and stage = 'knockout'
      and round = m.round + 1 and position = m.position / 2;
    if coalesce(next_scored, false) then
      raise exception '다음 라운드 경기 결과가 이미 있어 고칠 수 없습니다.';
    end if;
  end if;

  update public.matches set score1 = p_score1, score2 = p_score2 where id = p_match_id;
  perform private.advance_winner(p_match_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 본선 만들기
-- p_pairs: [["<team_id>", "<team_id>" | null], ...]  첫 라운드 경기 순서대로
-- ---------------------------------------------------------------------------

create function private.create_knockout(p_tournament_id uuid, p_pairs jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.tournaments := private.require_admin(p_tournament_id);
  match_count integer := jsonb_array_length(p_pairs);
  rounds integer;
  r integer;
  p integer;
  pair jsonb;
  a uuid;
  b uuid;
  placed uuid[] := '{}';
  bye_count integer := 0;
  first_round_id uuid;
begin
  if t.stage <> 'group_stage' then
    raise exception '예선 리그 중에만 본선을 만들 수 있습니다.';
  end if;
  if exists (
    select 1 from public.matches
    where tournament_id = p_tournament_id and stage = 'group' and score1 is null
  ) then
    raise exception '모든 예선 경기에 결과가 있어야 본선을 만들 수 있습니다.';
  end if;
  if match_count < 1 or (match_count & (match_count - 1)) <> 0 then
    raise exception '본선 대진의 경기 수가 올바르지 않습니다.';
  end if;

  rounds := 1;
  while (1 << rounds) < match_count * 2 loop
    rounds := rounds + 1;
  end loop;

  for p in 0..match_count - 1 loop
    pair := p_pairs -> p;
    a := nullif(pair ->> 0, '')::uuid;
    b := nullif(pair ->> 1, '')::uuid;
    if a is null then
      raise exception '본선 첫 경기의 첫 자리가 비어 있습니다.';
    end if;
    if b is null then
      bye_count := bye_count + 1;
    end if;
    if a = any (placed) or (b is not null and b = any (placed)) or a = b then
      raise exception '한 팀이 본선 대진에 두 번 들어갈 수 없습니다.';
    end if;
    if not exists (select 1 from public.teams where id = a and tournament_id = p_tournament_id)
       or (b is not null and not exists (
         select 1 from public.teams where id = b and tournament_id = p_tournament_id)) then
      raise exception '이 대회의 팀만 본선에 넣을 수 있습니다.';
    end if;
    placed := placed || a;
    if b is not null then
      placed := placed || b;
    end if;
  end loop;
  if array_length(placed, 1) < 2 then
    raise exception '본선에는 두 팀 이상이 필요합니다.';
  end if;

  -- 뒤 라운드의 빈 경기부터 만든다.
  for r in 2..rounds loop
    for p in 0..(match_count >> (r - 1)) - 1 loop
      insert into public.matches (tournament_id, stage, round, position)
      values (p_tournament_id, 'knockout', r, p);
    end loop;
  end loop;

  for p in 0..match_count - 1 loop
    pair := p_pairs -> p;
    a := (pair ->> 0)::uuid;
    b := nullif(pair ->> 1, '')::uuid;
    insert into public.matches (tournament_id, stage, round, position, team1_id, team2_id, is_bye)
    values (p_tournament_id, 'knockout', 1, p, a, b, b is null)
    returning id into first_round_id;
    if b is null then
      perform private.advance_winner(first_round_id);
    end if;
  end loop;

  update public.tournaments set stage = 'knockout' where id = p_tournament_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 권한: private 함수는 로그인한 사용자만 실행할 수 있고, 내부 도우미는 막는다.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.create_tournament(text, date),
  private.register_team(uuid, uuid),
  private.cancel_team(uuid),
  private.confirm_groups(uuid, jsonb),
  private.submit_result(uuid, integer, integer),
  private.admin_set_result(uuid, integer, integer),
  private.create_knockout(uuid, jsonb)
to authenticated;

-- ---------------------------------------------------------------------------
-- Data API로 부르는 공개 함수. 호출자 권한(security invoker)으로 private 함수를 부른다.
-- ---------------------------------------------------------------------------

create function public.create_tournament(p_name text, p_held_on date)
returns uuid language sql security invoker set search_path = ''
as $$ select private.create_tournament(p_name, p_held_on) $$;

create function public.register_team(p_tournament_id uuid, p_partner_id uuid)
returns uuid language sql security invoker set search_path = ''
as $$ select private.register_team(p_tournament_id, p_partner_id) $$;

create function public.cancel_team(p_team_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.cancel_team(p_team_id) $$;

create function public.confirm_groups(p_tournament_id uuid, p_assignments jsonb)
returns void language sql security invoker set search_path = ''
as $$ select private.confirm_groups(p_tournament_id, p_assignments) $$;

create function public.submit_result(p_match_id uuid, p_score1 integer, p_score2 integer)
returns void language sql security invoker set search_path = ''
as $$ select private.submit_result(p_match_id, p_score1, p_score2) $$;

create function public.admin_set_result(p_match_id uuid, p_score1 integer, p_score2 integer)
returns void language sql security invoker set search_path = ''
as $$ select private.admin_set_result(p_match_id, p_score1, p_score2) $$;

create function public.create_knockout(p_tournament_id uuid, p_pairs jsonb)
returns void language sql security invoker set search_path = ''
as $$ select private.create_knockout(p_tournament_id, p_pairs) $$;

revoke all on function
  public.create_tournament(text, date),
  public.register_team(uuid, uuid),
  public.cancel_team(uuid),
  public.confirm_groups(uuid, jsonb),
  public.submit_result(uuid, integer, integer),
  public.admin_set_result(uuid, integer, integer),
  public.create_knockout(uuid, jsonb)
from public, anon;
grant execute on function
  public.create_tournament(text, date),
  public.register_team(uuid, uuid),
  public.cancel_team(uuid),
  public.confirm_groups(uuid, jsonb),
  public.submit_result(uuid, integer, integer),
  public.admin_set_result(uuid, integer, integer),
  public.create_knockout(uuid, jsonb)
to authenticated;
