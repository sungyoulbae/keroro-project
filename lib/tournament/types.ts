import type { Player } from "@/lib/auth";

export type TournamentStage = "registration" | "group_stage" | "knockout";

export type Team = {
  id: string;
  player1: Player;
  player2: Player;
  groupNo: number | null;
};

export type Match = {
  id: string;
  stage: "group" | "knockout";
  groupNo: number | null;
  round: number | null;
  position: number;
  team1Id: string | null;
  team2Id: string | null;
  score1: number | null;
  score2: number | null;
  isBye: boolean;
};

export type TournamentDetail = {
  id: string;
  name: string;
  heldOn: string;
  stage: TournamentStage;
  groupCount: number | null;
  admin: Player;
  teams: Team[];
  matches: Match[];
};

export type TournamentSummary = {
  id: string;
  name: string;
  heldOn: string;
  stage: TournamentStage;
  adminName: string;
  teamCount: number;
};
