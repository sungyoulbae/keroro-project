-- 클럽 만들기, 가입 신청, 운영자 넘기기 규칙을 DB에서 직접 확인한다. 끝에서 모두 되돌린다.
-- 실행: bunx supabase db query --remote --yes -f supabase/tests/club_flow.sql -o table
begin;

create temporary table _log (step serial, label text, ok boolean, detail text);
grant all on _log to authenticated, anon;
grant usage, select on sequence _log_step_seq to authenticated, anon;

create temporary table _ids (k text primary key, v uuid);
grant all on _ids to authenticated;

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-0000000000a1', 'c-a@example.test', '{"display_name":"에이"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'c-b@example.test', '{"display_name":"비"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c1', 'c-c@example.test', '{"display_name":"씨"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d1', 'c-d@example.test', '{"display_name":"디"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e1', 'c-e@example.test', '{"display_name":"이"}', 'authenticated', 'authenticated');

create or replace function pg_temp.act_as(uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.expect_error(label text, sql text, needle text) returns void language plpgsql as $$
begin
  begin
    execute sql;
    insert into _log (label, ok, detail) values (label, false, '오류가 나지 않음');
  exception when others then
    insert into _log (label, ok, detail) values (label, position(needle in sqlerrm) > 0, sqlerrm);
  end;
end $$;

-- 클럽 만들기 ------------------------------------------------------------------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
insert into _ids values ('club', public.create_club('가평', '  검증클럽 '));
insert into _log (label, ok, detail)
select '클럽 이름은 시·군_이름_Club으로 만들어지고 만든 사람이 운영자이자 회원이다',
  c.name = '가평_검증클럽_Club' and c.operator_id = '00000000-0000-0000-0000-0000000000a1'
  and exists (select 1 from public.club_members m where m.club_id = c.id and m.player_id = c.operator_id),
  c.name
from public.clubs c where c.id = (select v from _ids where k = 'club');

select pg_temp.expect_error('운영 중인 클럽이 있으면 새 클럽을 만들 수 없다',
  $q$select public.create_club('연천', '검증두번째')$q$, '이미 운영 중인 클럽');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_error('같은 이름의 클럽은 만들 수 없다',
  $q$select public.create_club('가평', '검증클럽')$q$, '같은 이름의 클럽');
select pg_temp.expect_error('경기도 시·군이 아니면 거절된다',
  $q$select public.create_club('서울', '케로로')$q$, '경기도 시·군');
select pg_temp.expect_error('클럽 이름에 밑줄을 쓸 수 없다',
  $q$select public.create_club('성남', '케_로로')$q$, '밑줄');
select pg_temp.expect_error('클럽 이름이 비면 거절된다',
  $q$select public.create_club('성남', '   ')$q$, '1–20자');
select pg_temp.expect_error('클럽 테이블에 직접 쓸 수 없다',
  $q$insert into public.clubs (region, short_name, operator_id, created_by)
     values ('성남', '직접', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b1')$q$,
  'permission denied');

-- 가입 신청 --------------------------------------------------------------------
select public.request_join((select v from _ids where k = 'club'));
select pg_temp.expect_error('대기 중인 신청이 있으면 다시 신청할 수 없다',
  format('select public.request_join(%L)', (select v from _ids where k = 'club')), '이미 가입 신청');
select pg_temp.expect_error('운영자가 아니면 신청을 승인할 수 없다',
  format('select public.respond_join_request(%L, %L, true)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000b1'), '클럽 운영자만');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000c1');
select public.request_join((select v from _ids where k = 'club'));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');
select public.request_join((select v from _ids where k = 'club'));

select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
insert into _log (label, ok, detail)
select '다른 사람의 가입 신청은 볼 수 없다', count(*) = 0, count(*)::text from public.club_join_requests;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
insert into _log (label, ok, detail)
select '신청한 본인은 자기 신청만 본다', count(*) = 1, count(*)::text from public.club_join_requests;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
insert into _log (label, ok, detail)
select '운영자는 자기 클럽의 신청을 모두 본다', count(*) = 3, count(*)::text from public.club_join_requests;

select public.respond_join_request((select v from _ids where k = 'club'), '00000000-0000-0000-0000-0000000000b1', true);
select public.respond_join_request((select v from _ids where k = 'club'), '00000000-0000-0000-0000-0000000000c1', true);
select public.respond_join_request((select v from _ids where k = 'club'), '00000000-0000-0000-0000-0000000000d1', false);
insert into _log (label, ok, detail)
select '승인하면 회원이 되고 거절하면 신청만 사라진다',
  (select count(*) from public.club_members where club_id = (select v from _ids where k = 'club')) = 3
  and not exists (select 1 from public.club_join_requests where club_id = (select v from _ids where k = 'club')),
  null;

select pg_temp.expect_error('이미 회원이면 신청할 수 없다',
  format('select public.request_join(%L)', (select v from _ids where k = 'club')), '이미 이 클럽의 회원');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');
select public.request_join((select v from _ids where k = 'club'));
select public.cancel_join_request((select v from _ids where k = 'club'));
insert into _log (label, ok, detail)
select '거절된 사람은 다시 신청할 수 있고, 대기 중인 신청은 취소할 수 있다',
  not exists (select 1 from public.club_join_requests where player_id = '00000000-0000-0000-0000-0000000000d1'), null;

-- 탈퇴와 내보내기 ----------------------------------------------------------------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_error('운영자는 넘기기 전에 탈퇴할 수 없다',
  format('select public.leave_club(%L)', (select v from _ids where k = 'club')), '운영자를 다른 회원에게 넘긴 뒤');
select pg_temp.expect_error('운영자 자신은 내보낼 수 없다',
  format('select public.remove_member(%L, %L)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000a1'), '운영자는 내보낼 수 없습니다');
select public.remove_member((select v from _ids where k = 'club'), '00000000-0000-0000-0000-0000000000c1');
insert into _log (label, ok, detail)
select '운영자는 회원을 내보낼 수 있다',
  not exists (select 1 from public.club_members where player_id = '00000000-0000-0000-0000-0000000000c1'), null;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_error('운영자가 아니면 회원을 내보낼 수 없다',
  format('select public.remove_member(%L, %L)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000a1'), '클럽 운영자만');

-- 다시 가입시켜 둔다
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c1');
select public.request_join((select v from _ids where k = 'club'));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select public.respond_join_request((select v from _ids where k = 'club'), '00000000-0000-0000-0000-0000000000c1', true);

-- 운영자 넘기기 ----------------------------------------------------------------
-- 비는 자기 클럽을 따로 운영한다. 여러 클럽에 동시에 속할 수 있다.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
insert into _ids values ('club2', public.create_club('연천', '검증두번째'));
insert into _log (label, ok, detail)
select '한 플레이어는 여러 클럽에 속할 수 있다',
  (select count(*) from public.club_members where player_id = '00000000-0000-0000-0000-0000000000b1') = 2, null;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select pg_temp.expect_error('운영자가 아니면 운영자를 넘길 수 없다',
  format('select public.transfer_operator(%L, %L)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000b1'), '클럽 운영자만');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect_error('다른 클럽을 운영 중인 회원에게는 넘길 수 없다',
  format('select public.transfer_operator(%L, %L)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000b1'), '이미 연천_검증두번째_Club을 운영');
select pg_temp.expect_error('회원이 아닌 사람에게는 넘길 수 없다',
  format('select public.transfer_operator(%L, %L)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000e1'), '이 클럽의 회원에게만');

select public.transfer_operator((select v from _ids where k = 'club'), '00000000-0000-0000-0000-0000000000c1');
insert into _log (label, ok, detail)
select '운영자를 넘기면 원래 운영자는 일반 회원으로 남는다',
  (select operator_id from public.clubs where id = (select v from _ids where k = 'club')) = '00000000-0000-0000-0000-0000000000c1'
  and exists (select 1 from public.club_members where club_id = (select v from _ids where k = 'club')
              and player_id = '00000000-0000-0000-0000-0000000000a1'),
  null;

select pg_temp.expect_error('넘긴 뒤에는 운영자 기능을 쓸 수 없다',
  format('select public.remove_member(%L, %L)', (select v from _ids where k = 'club'),
    '00000000-0000-0000-0000-0000000000b1'), '클럽 운영자만');

insert into _ids values ('club3', public.create_club('과천', '검증새클럽'));
insert into _log (label, ok, detail)
select '운영자를 넘겨 운영 중인 클럽이 없으면 새 클럽을 만들 수 있다',
  (select operator_id from public.clubs where id = (select v from _ids where k = 'club3')) = '00000000-0000-0000-0000-0000000000a1',
  null;

select public.leave_club((select v from _ids where k = 'club'));
insert into _log (label, ok, detail)
select '일반 회원은 탈퇴할 수 있다',
  not exists (select 1 from public.club_members where club_id = (select v from _ids where k = 'club')
              and player_id = '00000000-0000-0000-0000-0000000000a1'),
  null;

-- 로그인하지 않은 요청 ------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select pg_temp.expect_error('로그인하지 않으면 클럽을 볼 수 없다',
  'select count(*) from public.clubs', 'permission denied');
select pg_temp.expect_error('로그인하지 않으면 클럽 함수를 부를 수 없다',
  $q$select public.create_club('수원', 'x')$q$, 'permission denied');

reset role;
select step, ok, label, detail from _log order by step;
rollback;
