-- 대회 흐름과 권한 규칙을 DB에서 직접 확인한다. 끝에서 모두 되돌린다.
-- 실행: bunx supabase db query --remote -f supabase/tests/tournament_flow.sql
begin;

create temporary table _log (step serial, label text, ok boolean, detail text);
grant all on _log to authenticated, anon;
grant usage, select on sequence _log_step_seq to authenticated, anon;

-- 가짜 사용자 다섯 명 (가입 트리거로 프로필이 만들어진다)
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 't-admin@example.test', '{"display_name":"관리자"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 't-b@example.test', '{"display_name":"비"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 't-c@example.test', '{"display_name":"씨"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000d', 't-d@example.test', '{"display_name":"디"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000e', 't-e@example.test', '{}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000f', 't-f@example.test', '{}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000011', 't-g@example.test', '{}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000012', 't-h@example.test', '{}', 'authenticated', 'authenticated');

insert into _log (label, ok, detail)
select '가입하면 프로필이 생기고 표시 이름이 없으면 이메일 앞부분을 쓴다',
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a') = '관리자'
  and (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000e') = 't-e', null;

create temporary table _ids (k text primary key, v uuid);
grant all on _ids to authenticated;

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

-- 관리자가 대회를 만든다
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into _ids values ('t', public.create_tournament('테스트 대회', '2026-12-20'));
insert into _log (label, ok, detail)
select '대회를 만든 사람이 관리자가 된다',
  (select admin_id from public.tournaments where id = (select v from _ids where k = 't')) = '00000000-0000-0000-0000-00000000000a', null;

select pg_temp.expect_error('직접 insert는 막힌다',
  $q$insert into public.tournaments (name, held_on, admin_id) values ('x', '2026-12-20', '00000000-0000-0000-0000-00000000000a')$q$,
  'permission denied');

-- 팀 신청: a+b, c+d, e+f, g+h
insert into _ids values ('ab', public.register_team((select v from _ids where k = 't'), '00000000-0000-0000-0000-00000000000b'));
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');
insert into _ids values ('cd', public.register_team((select v from _ids where k = 't'), '00000000-0000-0000-0000-00000000000d'));

select pg_temp.expect_error('이미 신청한 플레이어를 파트너로 고르면 거절된다',
  format('select public.register_team(%L, %L)', (select v from _ids where k = 't'), '00000000-0000-0000-0000-00000000000b'),
  '이미 이 대회에 신청한');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
select pg_temp.expect_error('자기 자신은 파트너로 고를 수 없다',
  format('select public.register_team(%L, %L)', (select v from _ids where k = 't'), '00000000-0000-0000-0000-00000000000e'),
  '자기 자신');
insert into _ids values ('ef', public.register_team((select v from _ids where k = 't'), '00000000-0000-0000-0000-00000000000f'));
select pg_temp.act_as('00000000-0000-0000-0000-000000000011');
insert into _ids values ('gh', public.register_team((select v from _ids where k = 't'), '00000000-0000-0000-0000-000000000012'));

-- 취소와 재신청
select pg_temp.act_as('00000000-0000-0000-0000-000000000012');
select public.cancel_team((select v from _ids where k = 'gh'));
insert into _log (label, ok, detail)
select '팀원이 조편성 전에 신청을 취소할 수 있다',
  not exists (select 1 from public.teams where id = (select v from _ids where k = 'gh')), null;
delete from _ids where k = 'gh';
insert into _ids values ('gh', public.register_team((select v from _ids where k = 't'), '00000000-0000-0000-0000-000000000011'));

select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error('관리자가 아니면 조편성을 확정할 수 없다',
  format('select public.confirm_groups(%L, %L)', (select v from _ids where k = 't'),
    json_build_object((select v from _ids where k = 'ab'), 1, (select v from _ids where k = 'cd'), 1,
      (select v from _ids where k = 'ef'), 1, (select v from _ids where k = 'gh'), 1)),
  '대회 관리자만');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error('한 팀만 있는 그룹은 확정할 수 없다',
  format('select public.confirm_groups(%L, %L)', (select v from _ids where k = 't'),
    json_build_object((select v from _ids where k = 'ab'), 1, (select v from _ids where k = 'cd'), 1,
      (select v from _ids where k = 'ef'), 1, (select v from _ids where k = 'gh'), 2)),
  '두 팀 이상');
select pg_temp.expect_error('배정되지 않은 팀이 있으면 확정할 수 없다',
  format('select public.confirm_groups(%L, %L)', (select v from _ids where k = 't'),
    json_build_object((select v from _ids where k = 'ab'), 1, (select v from _ids where k = 'cd'), 1,
      (select v from _ids where k = 'ef'), 1)),
  '모든 팀을');

-- 그룹 1: ab, cd / 그룹 2: ef, gh
select public.confirm_groups((select v from _ids where k = 't'),
  json_build_object((select v from _ids where k = 'ab'), 1, (select v from _ids where k = 'cd'), 1,
    (select v from _ids where k = 'ef'), 2, (select v from _ids where k = 'gh'), 2)::jsonb);
insert into _log (label, ok, detail)
select '확정하면 그룹마다 모든 팀 쌍의 예선 경기가 생기고 신청이 마감된다',
  (select count(*) from public.matches where tournament_id = (select v from _ids where k = 't') and stage = 'group') = 2
  and (select stage from public.tournaments where id = (select v from _ids where k = 't')) = 'group_stage', null;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
select pg_temp.expect_error('조편성 확정 뒤에는 취소할 수 없다',
  format('select public.cancel_team(%L)', (select v from _ids where k = 'ef')), '취소할 수 없습니다');

-- 결과 입력
insert into _ids
select 'g1', id from public.matches where tournament_id = (select v from _ids where k = 't') and group_no = 1;
insert into _ids
select 'g2', id from public.matches where tournament_id = (select v from _ids where k = 't') and group_no = 2;

select pg_temp.expect_error('경기에 나서지 않은 플레이어는 결과를 입력할 수 없다',
  format('select public.submit_result(%L, 6, 4)', (select v from _ids where k = 'g1')), '나선 플레이어만');
select pg_temp.expect_error('같은 점수는 거절된다',
  format('select public.submit_result(%L, 6, 6)', (select v from _ids where k = 'g2')), '같을 수 없습니다');
select pg_temp.expect_error('직접 update는 막힌다',
  format('update public.matches set score1 = 6, score2 = 0 where id = %L', (select v from _ids where k = 'g2')),
  'permission denied');

select public.submit_result((select v from _ids where k = 'g2'), 6, 3);
select pg_temp.act_as('00000000-0000-0000-0000-000000000011');
select pg_temp.expect_error('결과가 입력된 경기는 플레이어가 바꿀 수 없다',
  format('select public.submit_result(%L, 6, 0)', (select v from _ids where k = 'g2')), '이미 결과가');

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error('예선 결과가 비어 있으면 본선을 만들 수 없다',
  format('select public.create_knockout(%L, %L)', (select v from _ids where k = 't'),
    json_build_array(json_build_array((select v from _ids where k = 'ab'), (select v from _ids where k = 'ef')))),
  '모든 예선 경기에');
select public.submit_result((select v from _ids where k = 'g1'), 6, 2);
select public.admin_set_result((select v from _ids where k = 'g2'), 6, 4);
insert into _log (label, ok, detail)
select '관리자는 입력된 결과를 고칠 수 있다',
  (select score2 from public.matches where id = (select v from _ids where k = 'g2')) = 4, null;

-- 본선: 3팀 → 4자리, 부전승 1
select public.create_knockout((select v from _ids where k = 't'),
  json_build_array(
    json_build_array((select v from _ids where k = 'ab'), null),
    json_build_array((select v from _ids where k = 'cd'), (select v from _ids where k = 'ef'))
  )::jsonb);
insert into _log (label, ok, detail)
select '부전승 팀은 바로 다음 라운드에 들어간다',
  (select team1_id from public.matches where tournament_id = (select v from _ids where k = 't')
     and stage = 'knockout' and round = 2 and position = 0) = (select v from _ids where k = 'ab'), null;

insert into _ids
select 'k1', id from public.matches where tournament_id = (select v from _ids where k = 't')
  and stage = 'knockout' and round = 1 and position = 1;
insert into _ids
select 'final', id from public.matches where tournament_id = (select v from _ids where k = 't')
  and stage = 'knockout' and round = 2;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000f');
select public.submit_result((select v from _ids where k = 'k1'), 3, 6);
insert into _log (label, ok, detail)
select '본선 결과를 입력하면 이긴 팀이 다음 라운드에 들어간다',
  (select team2_id from public.matches where id = (select v from _ids where k = 'final')) = (select v from _ids where k = 'ef'), null;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select public.admin_set_result((select v from _ids where k = 'k1'), 6, 3);
insert into _log (label, ok, detail)
select '다음 라운드 결과가 없을 때 관리자가 고치면 올라간 팀도 바뀐다',
  (select team2_id from public.matches where id = (select v from _ids where k = 'final')) = (select v from _ids where k = 'cd'), null;

select public.submit_result((select v from _ids where k = 'final'), 6, 1);
select pg_temp.expect_error('다음 라운드 결과가 있으면 관리자도 고칠 수 없다',
  format('select public.admin_set_result(%L, 3, 6)', (select v from _ids where k = 'k1')), '다음 라운드');
select pg_temp.expect_error('본선이 시작되면 예선 결과를 고칠 수 없다',
  format('select public.admin_set_result(%L, 2, 6)', (select v from _ids where k = 'g1')), '본선이 시작된');

-- 로그인하지 않은 요청
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
insert into _log (label, ok, detail)
select '로그인하지 않아도 대회와 경기를 볼 수 있다',
  (select count(*) from public.tournaments) > 0 and (select count(*) from public.matches) > 0, null;
select pg_temp.expect_error('로그인하지 않으면 대회에 직접 쓸 수 없다',
  $q$insert into public.tournaments (name, held_on, admin_id)
     values ('x', '2026-12-20', '00000000-0000-0000-0000-00000000000a')$q$, 'permission denied');
select pg_temp.expect_error('로그인하지 않으면 클럽은 볼 수 없다',
  'select count(*) from public.clubs', 'permission denied');
select pg_temp.expect_error('로그인하지 않으면 함수를 부를 수 없다',
  $q$select public.create_tournament('x', '2026-12-20')$q$, 'permission denied');

reset role;
select step, ok, label, detail from _log order by step;
rollback;
