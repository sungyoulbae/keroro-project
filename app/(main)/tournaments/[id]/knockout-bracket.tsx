import { ChampionIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { BracketMatch, type BracketTeam } from "@/app/(main)/tournaments/[id]/bracket-match";
import { BracketScroller } from "@/app/(main)/tournaments/[id]/bracket-scroller";
import { cn } from "@/lib/utils";
import type { Match, TournamentDetail } from "@/lib/tournament/types";
import {
  canAdminEditResult,
  canSubmitResult,
  champion,
  isInMatch,
  knockoutRoundCount,
  matchWinner,
  roundLabel,
} from "@/lib/tournament/view";

type Props = {
  tournament: TournamentDetail;
  meId: string;
  isAdmin: boolean;
};

/**
 * 본선 대진표. 위에 우승 트로피, 그 아래 결승, 맨 아래 첫 라운드를 두는 나무 모양이다.
 * 첫 라운드 경기 하나가 한 칸을 차지하고, 위 라운드 경기는 아래 두 경기의 폭을 합친 칸 가운데에 놓인다.
 * 경기 (round, position)의 승자는 (round + 1, position / 2)로 올라간다.
 */
export function KnockoutBracket({ tournament, meId, isAdmin }: Props) {
  const total = knockoutRoundCount(tournament.matches);
  if (total === 0) return null;
  const leaves = 2 ** (total - 1);
  const byRound = (round: number) =>
    tournament.matches
      .filter((m) => m.stage === "knockout" && m.round === round)
      .sort((a, b) => a.position - b.position);
  const teamOf = (id: string | null): BracketTeam => {
    const team = id ? tournament.teams.find((t) => t.id === id) : undefined;
    return team ? { id: team.id, players: [team.player1.displayName, team.player2.displayName] } : null;
  };
  const winnerId = champion(tournament.matches);
  const winner = teamOf(winnerId);
  const rounds = Array.from({ length: total }, (_, i) => total - i);

  return (
    <BracketScroller>
      <div
        className="grid min-w-max"
        style={{ gridTemplateColumns: `auto repeat(${leaves}, minmax(7rem, 1fr))` }}
      >
        <div />
        <div className="flex flex-col items-center gap-1 pb-0" style={{ gridColumn: `span ${leaves}` }}>
          <HugeiconsIcon
            icon={ChampionIcon}
            strokeWidth={1.75}
            className={cn("size-10", winner ? "text-primary" : "text-muted-foreground")}
          />
          <p className={cn("text-sm", winner ? "font-semibold text-primary" : "text-muted-foreground")}>
            {winner ? winner.players.join(" · ") : "우승 미정"}
          </p>
          <Line vertical active={winner !== null} className="h-4" />
        </div>

        {rounds.map((round) => (
          <Row
            key={round}
            label={roundLabel(round, total)}
            round={round}
            total={total}
            matches={byRound(round)}
            championId={winnerId}
            render={(match) => (
              <BracketMatch
                tournamentId={tournament.id}
                match={match}
                label={`${roundLabel(round, total)} ${match.position + 1}경기`}
                team1={teamOf(match.team1Id)}
                team2={teamOf(match.team2Id)}
                isMine={isInMatch(match, tournament.teams, meId)}
                canSubmit={canSubmitResult(match, tournament.teams, meId)}
                canAdminEdit={isAdmin && canAdminEditResult(match, tournament.matches, tournament.stage)}
              />
            )}
          />
        ))}
      </div>
    </BracketScroller>
  );
}

function Row({
  label,
  round,
  total,
  matches,
  championId,
  render,
}: {
  label: string;
  round: number;
  total: number;
  matches: Match[];
  championId: string | null;
  render: (match: Match) => React.ReactNode;
}) {
  const span = 2 ** (round - 1);
  return (
    <>
      <div className="flex items-center pr-3 text-xs whitespace-nowrap text-muted-foreground">{label}</div>
      {matches.map((match) => {
        // 우승 팀이 올라온 길만 강조한다.
        const onPath = championId !== null && matchWinner(match) === championId;
        const championPlayed = championId !== null && (match.team1Id === championId || match.team2Id === championId);
        const isLeft = match.position % 2 === 0;
        return (
          <div key={match.id} className="flex flex-col items-center" style={{ gridColumn: `span ${span}` }}>
            {/* 위 라운드로 이어지는 선: 반쪽 가로선과 가운데 세로선 */}
            <div className="relative h-4 w-full">
              {round < total && (
                <Line
                  active={onPath}
                  className={cn("absolute top-0", isLeft ? "right-0 left-1/2" : "right-1/2 left-0")}
                />
              )}
              <Line vertical active={onPath} className="absolute top-0 left-1/2 h-full -translate-x-1/2" />
            </div>
            <div className="w-full max-w-44 px-1">{render(match)}</div>
            {/* 아래 라운드에서 올라오는 선 */}
            {round > 1 && (
              <Line vertical active={championPlayed} className="min-h-4 flex-1" />
            )}
          </div>
        );
      })}
    </>
  );
}

function Line({ vertical, active, className }: { vertical?: boolean; active: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(vertical ? "w-0.5" : "h-0.5", active ? "bg-primary" : "bg-border", className)}
    />
  );
}
