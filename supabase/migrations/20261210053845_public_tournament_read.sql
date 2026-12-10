-- 대회 일정과 결과를 로그인하지 않은 방문자(anon)도 읽을 수 있게 연다.
-- 쓰기는 그대로 로그인한 사용자의 함수 호출로만 한다. 클럽 테이블은 계속 로그인한 사용자만 읽는다.

create policy "방문자는 프로필을 볼 수 있다" on public.profiles
  for select to anon using (true);
create policy "방문자는 대회를 볼 수 있다" on public.tournaments
  for select to anon using (true);
create policy "방문자는 팀을 볼 수 있다" on public.teams
  for select to anon using (true);
create policy "방문자는 팀 구성원을 볼 수 있다" on public.team_members
  for select to anon using (true);
create policy "방문자는 경기를 볼 수 있다" on public.matches
  for select to anon using (true);

grant select on public.profiles, public.tournaments, public.teams,
  public.team_members, public.matches to anon;
