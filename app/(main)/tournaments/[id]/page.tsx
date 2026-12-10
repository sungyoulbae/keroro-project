import { notFound } from "next/navigation";

import { GroupingPanel } from "@/app/(main)/tournaments/[id]/grouping";
import { KnockoutSetup } from "@/app/(main)/tournaments/[id]/knockout-setup";
import { MatchRow } from "@/app/(main)/tournaments/[id]/match-row";
import { CancelTeamButton, RegisterForm } from "@/app/(main)/tournaments/[id]/registration";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePlayer, type Player } from "@/lib/auth";
import { formatKoreanDate } from "@/lib/tournament/dates";
import { STAGE_LABEL } from "@/lib/tournament/labels";
import { getTournament, listPlayers } from "@/lib/tournament/queries";
import { computeStandings } from "@/lib/tournament/rules";
import type { Match, Team, TournamentDetail } from "@/lib/tournament/types";
import {
  canAdminEditResult,
  canSubmitResult,
  champion,
  isInMatch,
  knockoutRoundCount,
  knockoutTeamIds,
  playerIdsOf,
  roundLabel,
  teamName,
} from "@/lib/tournament/view";

export default async function TournamentPage({ params }: PageProps<"/tournaments/[id]">) {
  const { id } = await params;
  const me = await requirePlayer();
  const tournament = await getTournament(id);
  if (!tournament) notFound();

  const isAdmin = tournament.admin.id === me.id;
  const names = Object.fromEntries(tournament.teams.map((t) => [t.id, teamName(t)]));
  const winnerId = champion(tournament.matches);

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">{tournament.name}</h1>
          <Badge variant="secondary">{STAGE_LABEL[tournament.stage]}</Badge>
          {isAdmin && <Badge variant="outline">내가 관리하는 대회</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {formatKoreanDate(tournament.heldOn)} · 관리자 {tournament.admin.displayName} · 복식 {tournament.teams.length}팀
        </p>
      </header>

      {winnerId && (
        <Alert>
          <AlertTitle>우승</AlertTitle>
          <AlertDescription className="text-base font-semibold text-foreground">
            {names[winnerId]}
          </AlertDescription>
        </Alert>
      )}

      {tournament.stage === "registration" ? (
        <RegistrationSection tournament={tournament} me={me} isAdmin={isAdmin} />
      ) : (
        <>
          {tournament.stage === "knockout" && (
            <KnockoutSection tournament={tournament} me={me} isAdmin={isAdmin} names={names} />
          )}
          <GroupSection tournament={tournament} me={me} isAdmin={isAdmin} names={names} />
        </>
      )}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-xl font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

async function RegistrationSection({
  tournament,
  me,
  isAdmin,
}: {
  tournament: TournamentDetail;
  me: Player;
  isAdmin: boolean;
}) {
  const registered = new Set(tournament.teams.flatMap(playerIdsOf));
  const myTeam = tournament.teams.find((t) => playerIdsOf(t).includes(me.id));
  const candidates = myTeam
    ? []
    : (await listPlayers()).filter((p) => p.id !== me.id && !registered.has(p.id));

  return (
    <>
      <Section
        title="참가 신청"
        description="가입한 플레이어 한 명을 파트너로 골라 2인 팀으로 신청합니다. 조편성이 확정되면 신청이 마감됩니다."
      >
        {myTeam ? (
          <p className="text-sm">
            <span className="font-medium">{teamName(myTeam)}</span> 팀으로 신청했습니다.
          </p>
        ) : (
          <RegisterForm tournamentId={tournament.id} candidates={candidates} />
        )}

        {tournament.teams.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 신청한 팀이 없습니다.</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-2xl border">
            {tournament.teams.map((team) => (
              <li key={team.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                <span className={team.id === myTeam?.id ? "font-semibold" : undefined}>
                  {teamName(team)}
                </span>
                {team.id === myTeam?.id && (
                  <CancelTeamButton tournamentId={tournament.id} teamId={team.id} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {isAdmin && (
        <Section title="조편성" description="대회 관리자만 볼 수 있습니다.">
          <GroupingPanel tournamentId={tournament.id} teams={tournament.teams} />
        </Section>
      )}
    </>
  );
}

function renderMatch(
  match: Match,
  tournament: TournamentDetail,
  me: Player,
  isAdmin: boolean,
  names: Record<string, string>
) {
  return (
    <MatchRow
      key={match.id}
      tournamentId={tournament.id}
      match={match}
      team1Name={match.team1Id ? names[match.team1Id] : ""}
      team2Name={match.team2Id ? names[match.team2Id] : ""}
      isMine={isInMatch(match, tournament.teams, me.id)}
      canSubmit={canSubmitResult(match, tournament.teams, me.id)}
      canAdminEdit={isAdmin && canAdminEditResult(match, tournament.matches, tournament.stage)}
    />
  );
}

function groupTeams(tournament: TournamentDetail, groupNo: number): Team[] {
  return tournament.teams.filter((t) => t.groupNo === groupNo);
}

function GroupSection({
  tournament,
  me,
  isAdmin,
  names,
}: {
  tournament: TournamentDetail;
  me: Player;
  isAdmin: boolean;
  names: Record<string, string>;
}) {
  const groupNos = Array.from({ length: tournament.groupCount ?? 0 }, (_, i) => i + 1);
  const groupMatches = tournament.matches.filter((m) => m.stage === "group");
  const standings = groupNos.map((groupNo) => ({
    groupNo,
    rows: computeStandings(
      groupTeams(tournament, groupNo).map((t) => t.id),
      groupMatches
        .filter((m) => m.groupNo === groupNo)
        .map((m) => ({ team1Id: m.team1Id!, team2Id: m.team2Id!, score1: m.score1, score2: m.score2 }))
    ),
  }));
  const remaining = groupMatches.filter((m) => m.score1 === null).length;
  const qualified = knockoutTeamIds(tournament.matches);
  const hasKnockout = qualified.size > 0;

  return (
    <>
      {tournament.stage === "group_stage" && isAdmin && (
        <Section title="본선 대진" description="대회 관리자만 볼 수 있습니다.">
          {remaining > 0 ? (
            <p className="text-sm text-muted-foreground">
              예선 경기 {remaining}개의 결과가 남아 있습니다. 모든 결과가 입력되면 본선을 만들 수 있습니다.
            </p>
          ) : (
            <KnockoutSetup tournamentId={tournament.id} groups={standings} names={names} />
          )}
        </Section>
      )}

      <Section
        title="예선 리그"
        description={
          "순위는 승수, 득실차, 두 팀만 같을 때는 맞대결 승자 순입니다. 결과는 그 경기에 나선 플레이어가 입력합니다." +
          (hasKnockout ? " 본선에 진출한 팀은 파란색, 탈락한 팀은 흐린 색으로 표시합니다." : "")
        }
      >
        <div className="grid gap-8 lg:grid-cols-2">
          {standings.map(({ groupNo, rows }) => (
            <div key={groupNo} className="flex flex-col gap-3">
              <h3 className="font-medium">{groupNo}그룹</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">순위</TableHead>
                    <TableHead>팀</TableHead>
                    <TableHead className="text-right">승</TableHead>
                    <TableHead className="text-right">패</TableHead>
                    <TableHead className="text-right">득실</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const mine = playerIdsOf(tournament.teams.find((t) => t.id === r.teamId)).includes(me.id);
                    const advanced = hasKnockout ? qualified.has(r.teamId) : undefined;
                    return (
                      <TableRow
                        key={r.teamId}
                        data-state={mine ? "selected" : undefined}
                        data-advanced={advanced}
                        className="data-[advanced=true]:text-primary data-[advanced=false]:text-muted-foreground"
                      >
                        <TableCell>{r.rank}</TableCell>
                        <TableCell className={mine || advanced ? "font-semibold" : undefined}>
                          {names[r.teamId]}
                          {advanced && <span className="sr-only"> (본선 진출)</span>}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{r.wins}</TableCell>
                        <TableCell className="text-right tabular-nums">{r.losses}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {r.gameDiff > 0 ? `+${r.gameDiff}` : r.gameDiff}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <div className="flex flex-col gap-2">
                {groupMatches
                  .filter((m) => m.groupNo === groupNo)
                  .map((m) => renderMatch(m, tournament, me, isAdmin, names))}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

function KnockoutSection({
  tournament,
  me,
  isAdmin,
  names,
}: {
  tournament: TournamentDetail;
  me: Player;
  isAdmin: boolean;
  names: Record<string, string>;
}) {
  const total = knockoutRoundCount(tournament.matches);
  const rounds = Array.from({ length: total }, (_, i) => i + 1);

  return (
    <Section title="본선" description="이긴 팀이 다음 라운드로 올라갑니다.">
      <div className="grid gap-6 md:grid-flow-col md:auto-cols-fr">
        {rounds.map((round) => (
          <div key={round} className="flex flex-col gap-2">
            <h3 className="font-medium">{roundLabel(round, total)}</h3>
            {tournament.matches
              .filter((m) => m.stage === "knockout" && m.round === round)
              .sort((a, b) => a.position - b.position)
              .map((m) => renderMatch(m, tournament, me, isAdmin, names))}
          </div>
        ))}
      </div>
    </Section>
  );
}
