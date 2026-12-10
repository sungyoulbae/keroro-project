-- 클럽과 클럽 회원, 가입 신청
-- 대회 스키마와 같은 원칙: 읽기는 RLS로, 쓰기는 권한을 검사하는 private 함수로만 한다.

-- ---------------------------------------------------------------------------
-- 테이블
-- ---------------------------------------------------------------------------

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  -- 경기도 31개 시·군. '시'와 '군'을 뺀 이름으로 저장한다.
  region text not null check (region in (
    '수원', '성남', '용인', '고양', '화성', '부천', '남양주', '안산', '평택', '안양',
    '시흥', '파주', '김포', '의정부', '광주', '하남', '광명', '군포', '양주', '오산',
    '이천', '안성', '구리', '의왕', '포천', '양평', '여주', '동두천', '과천', '가평', '연천'
  )),
  short_name text not null
    check (short_name = btrim(short_name) and char_length(short_name) between 1 and 20 and position('_' in short_name) = 0),
  name text generated always as (region || '_' || short_name || '_Club') stored,
  operator_id uuid not null references public.profiles (id),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create unique index clubs_name_idx on public.clubs (name);
-- 한 플레이어는 동시에 한 클럽만 운영한다.
create unique index clubs_operator_id_idx on public.clubs (operator_id);
create index clubs_created_by_idx on public.clubs (created_by);

create table public.club_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  player_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (club_id, player_id)
);
create index club_members_player_id_idx on public.club_members (player_id);

-- 대기 중인 가입 신청만 둔다. 승인, 거절, 취소하면 지운다.
create table public.club_join_requests (
  club_id uuid not null references public.clubs (id) on delete cascade,
  player_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (club_id, player_id)
);
create index club_join_requests_player_id_idx on public.club_join_requests (player_id);

-- ---------------------------------------------------------------------------
-- 읽기 권한
-- ---------------------------------------------------------------------------

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_join_requests enable row level security;

create policy "로그인한 플레이어는 클럽을 볼 수 있다" on public.clubs
  for select to authenticated using (true);
create policy "로그인한 플레이어는 클럽 회원을 볼 수 있다" on public.club_members
  for select to authenticated using (true);
create policy "가입 신청은 신청한 본인과 그 클럽 운영자만 본다" on public.club_join_requests
  for select to authenticated using (
    player_id = (select auth.uid())
    or exists (
      select 1 from public.clubs c
      where c.id = club_join_requests.club_id and c.operator_id = (select auth.uid())
    )
  );

revoke all on public.clubs, public.club_members, public.club_join_requests from anon;
revoke insert, update, delete, truncate on public.clubs, public.club_members,
  public.club_join_requests from authenticated;
grant select on public.clubs, public.club_members, public.club_join_requests to authenticated;

-- ---------------------------------------------------------------------------
-- 도우미
-- ---------------------------------------------------------------------------

-- 클럽 운영자인지 확인하고 클럽 행을 잠근다.
create function private.require_club_operator(p_club_id uuid)
returns public.clubs
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.clubs;
begin
  select * into c from public.clubs where id = p_club_id for update;
  if not found then
    raise exception '클럽을 찾을 수 없습니다.';
  end if;
  if c.operator_id <> private.require_uid() then
    raise exception '클럽 운영자만 할 수 있습니다.';
  end if;
  return c;
end;
$$;

-- ---------------------------------------------------------------------------
-- 클럽 만들기
-- ---------------------------------------------------------------------------

create function private.create_club(p_region text, p_short_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  short text := btrim(coalesce(p_short_name, ''));
  new_club uuid;
begin
  if p_region is null or p_region not in (
    '수원', '성남', '용인', '고양', '화성', '부천', '남양주', '안산', '평택', '안양',
    '시흥', '파주', '김포', '의정부', '광주', '하남', '광명', '군포', '양주', '오산',
    '이천', '안성', '구리', '의왕', '포천', '양평', '여주', '동두천', '과천', '가평', '연천'
  ) then
    raise exception '경기도 시·군을 골라 주세요.';
  end if;
  if char_length(short) not between 1 and 20 then
    raise exception '클럽 이름은 1–20자로 정해 주세요.';
  end if;
  if position('_' in short) > 0 then
    raise exception '클럽 이름에는 밑줄(_)을 쓸 수 없습니다.';
  end if;
  if exists (select 1 from public.clubs where operator_id = uid) then
    raise exception '이미 운영 중인 클럽이 있습니다. 한 사람은 한 클럽만 운영할 수 있습니다.';
  end if;
  if exists (select 1 from public.clubs where name = p_region || '_' || short || '_Club') then
    raise exception '같은 이름의 클럽이 이미 있습니다.';
  end if;

  insert into public.clubs (region, short_name, operator_id, created_by)
  values (p_region, short, uid, uid)
  returning id into new_club;
  insert into public.club_members (club_id, player_id) values (new_club, uid);
  -- 다른 클럽에 넣어 둔 신청과는 상관없다. 이 클럽에는 신청이 있을 수 없다.
  return new_club;
end;
$$;

-- ---------------------------------------------------------------------------
-- 가입 신청
-- ---------------------------------------------------------------------------

create function private.request_join(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  if not exists (select 1 from public.clubs where id = p_club_id) then
    raise exception '클럽을 찾을 수 없습니다.';
  end if;
  if exists (select 1 from public.club_members where club_id = p_club_id and player_id = uid) then
    raise exception '이미 이 클럽의 회원입니다.';
  end if;
  if exists (select 1 from public.club_join_requests where club_id = p_club_id and player_id = uid) then
    raise exception '이미 가입 신청을 했습니다. 운영자의 승인을 기다려 주세요.';
  end if;
  insert into public.club_join_requests (club_id, player_id) values (p_club_id, uid);
end;
$$;

create function private.cancel_join_request(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  delete from public.club_join_requests where club_id = p_club_id and player_id = uid;
  if not found then
    raise exception '취소할 가입 신청이 없습니다.';
  end if;
end;
$$;

create function private.respond_join_request(p_club_id uuid, p_player_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_club_operator(p_club_id);
  delete from public.club_join_requests where club_id = p_club_id and player_id = p_player_id;
  if not found then
    raise exception '대기 중인 가입 신청을 찾을 수 없습니다.';
  end if;
  if p_approve then
    insert into public.club_members (club_id, player_id) values (p_club_id, p_player_id)
    on conflict do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 탈퇴, 내보내기, 운영자 넘기기
-- ---------------------------------------------------------------------------

create function private.leave_club(p_club_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  c public.clubs;
begin
  select * into c from public.clubs where id = p_club_id for update;
  if not found then
    raise exception '클럽을 찾을 수 없습니다.';
  end if;
  if c.operator_id = uid then
    raise exception '클럽 운영자는 운영자를 다른 회원에게 넘긴 뒤 탈퇴할 수 있습니다.';
  end if;
  delete from public.club_members where club_id = p_club_id and player_id = uid;
  if not found then
    raise exception '이 클럽의 회원이 아닙니다.';
  end if;
end;
$$;

create function private.remove_member(p_club_id uuid, p_player_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.clubs := private.require_club_operator(p_club_id);
begin
  if p_player_id = c.operator_id then
    raise exception '클럽 운영자는 내보낼 수 없습니다.';
  end if;
  delete from public.club_members where club_id = p_club_id and player_id = p_player_id;
  if not found then
    raise exception '이 클럽의 회원이 아닙니다.';
  end if;
end;
$$;

create function private.transfer_operator(p_club_id uuid, p_new_operator_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.clubs := private.require_club_operator(p_club_id);
  other_club text;
begin
  if p_new_operator_id = c.operator_id then
    raise exception '이미 이 클럽의 운영자입니다.';
  end if;
  if not exists (
    select 1 from public.club_members where club_id = p_club_id and player_id = p_new_operator_id
  ) then
    raise exception '이 클럽의 회원에게만 운영자를 넘길 수 있습니다.';
  end if;
  select name into other_club from public.clubs where operator_id = p_new_operator_id;
  if other_club is not null then
    raise exception '그 회원은 이미 %을 운영하고 있어 넘길 수 없습니다.', other_club;
  end if;
  update public.clubs set operator_id = p_new_operator_id where id = p_club_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 권한
-- ---------------------------------------------------------------------------

revoke all on function
  private.require_club_operator(uuid),
  private.create_club(text, text),
  private.request_join(uuid),
  private.cancel_join_request(uuid),
  private.respond_join_request(uuid, uuid, boolean),
  private.leave_club(uuid),
  private.remove_member(uuid, uuid),
  private.transfer_operator(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  private.create_club(text, text),
  private.request_join(uuid),
  private.cancel_join_request(uuid),
  private.respond_join_request(uuid, uuid, boolean),
  private.leave_club(uuid),
  private.remove_member(uuid, uuid),
  private.transfer_operator(uuid, uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Data API로 부르는 공개 함수
-- ---------------------------------------------------------------------------

create function public.create_club(p_region text, p_short_name text)
returns uuid language sql security invoker set search_path = ''
as $$ select private.create_club(p_region, p_short_name) $$;

create function public.request_join(p_club_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.request_join(p_club_id) $$;

create function public.cancel_join_request(p_club_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.cancel_join_request(p_club_id) $$;

create function public.respond_join_request(p_club_id uuid, p_player_id uuid, p_approve boolean)
returns void language sql security invoker set search_path = ''
as $$ select private.respond_join_request(p_club_id, p_player_id, p_approve) $$;

create function public.leave_club(p_club_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.leave_club(p_club_id) $$;

create function public.remove_member(p_club_id uuid, p_player_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.remove_member(p_club_id, p_player_id) $$;

create function public.transfer_operator(p_club_id uuid, p_new_operator_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.transfer_operator(p_club_id, p_new_operator_id) $$;

revoke all on function
  public.create_club(text, text),
  public.request_join(uuid),
  public.cancel_join_request(uuid),
  public.respond_join_request(uuid, uuid, boolean),
  public.leave_club(uuid),
  public.remove_member(uuid, uuid),
  public.transfer_operator(uuid, uuid)
from public, anon;
grant execute on function
  public.create_club(text, text),
  public.request_join(uuid),
  public.cancel_join_request(uuid),
  public.respond_join_request(uuid, uuid, boolean),
  public.leave_club(uuid),
  public.remove_member(uuid, uuid),
  public.transfer_operator(uuid, uuid)
to authenticated;
