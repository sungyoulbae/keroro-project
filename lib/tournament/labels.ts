import type { TournamentStage } from "@/lib/tournament/types";

export const STAGE_LABEL: Record<TournamentStage, string> = {
  registration: "신청 중",
  group_stage: "예선 리그",
  knockout: "본선",
};
