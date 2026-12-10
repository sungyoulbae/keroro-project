import type { Match, Team, TournamentStage } from "@/lib/tournament/types";

export function matchWinner(match: Match): string | null {
  if (match.isBye) return match.team1Id;
  if (match.score1 === null || match.score2 === null) return null;
  return match.score1 > match.score2 ? match.team1Id : match.team2Id;
}

export function knockoutRoundCount(matches: readonly Match[]): number {
  return Math.max(0, ...matches.filter((m) => m.stage === "knockout").map((m) => m.round ?? 0));
}

export function roundLabel(round: number, totalRounds: number): string {
  if (round === totalRounds) return "결승";
  if (round === totalRounds - 1) return "준결승";
  return `${2 ** (totalRounds - round + 1)}강`;
}

export function playerIdsOf(team: Team | undefined): string[] {
  return team ? [team.player1.id, team.player2.id] : [];
}

export function isInMatch(match: Match, teams: readonly Team[], playerId: string): boolean {
  return [match.team1Id, match.team2Id].some((tid) =>
    playerIdsOf(teams.find((t) => t.id === tid)).includes(playerId)
  );
}

export function canSubmitResult(
  match: Match,
  teams: readonly Team[],
  playerId: string
): boolean {
  if (match.isBye || !match.team1Id || !match.team2Id) return false;
  if (match.score1 !== null) return false;
  return isInMatch(match, teams, playerId);
}

export function canAdminEditResult(
  match: Match,
  matches: readonly Match[],
  stage: TournamentStage
): boolean {
  if (match.isBye || !match.team1Id || !match.team2Id) return false;
  if (match.stage === "group") return stage !== "knockout";
  const next = matches.find(
    (m) =>
      m.stage === "knockout" &&
      m.round === (match.round ?? 0) + 1 &&
      m.position === Math.floor(match.position / 2)
  );
  return !next || next.score1 === null;
}

export function champion(matches: readonly Match[]): string | null {
  const total = knockoutRoundCount(matches);
  if (total === 0) return null;
  const final = matches.find((m) => m.stage === "knockout" && m.round === total);
  return final ? matchWinner(final) : null;
}

export function teamName(team: Team | undefined): string {
  return team ? `${team.player1.displayName} · ${team.player2.displayName}` : "";
}

/** 본선 첫 라운드에 들어간 팀, 곧 예선을 통과한 팀. 본선이 없으면 비어 있다. */
export function knockoutTeamIds(matches: readonly Match[]): Set<string> {
  const ids = new Set<string>();
  for (const match of matches) {
    if (match.stage !== "knockout" || match.round !== 1) continue;
    if (match.team1Id) ids.add(match.team1Id);
    if (match.team2Id) ids.add(match.team2Id);
  }
  return ids;
}

/** 월 일정 목록에 붙이는 대회 상태. 신청 중이면 모집 중, 우승 팀이 정해지면 종료다. */
export function scheduleStatus(
  stage: TournamentStage,
  hasChampion: boolean
): { label: "모집 중" | "진행 중" | "종료"; variant: "default" | "secondary" | "outline" } {
  if (stage === "registration") return { label: "모집 중", variant: "default" };
  if (hasChampion) return { label: "종료", variant: "outline" };
  return { label: "진행 중", variant: "secondary" };
}
