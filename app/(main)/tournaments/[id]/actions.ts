"use server";

import { revalidatePath } from "next/cache";

import { errorMessage, type ActionState } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";
import { validateScore } from "@/lib/tournament/rules";

async function call(
  tournamentId: string,
  fn: string,
  args: Record<string, unknown>
): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: errorMessage(error) };
  revalidatePath(`/tournaments/${tournamentId}`);
  return { error: null };
}

export async function registerTeam(
  tournamentId: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const partnerId = String(formData.get("partnerId") ?? "");
  if (!partnerId) return { error: "파트너를 골라 주세요." };
  return call(tournamentId, "register_team", {
    p_tournament_id: tournamentId,
    p_partner_id: partnerId,
  });
}

export async function cancelTeam(tournamentId: string, teamId: string): Promise<ActionState> {
  return call(tournamentId, "cancel_team", { p_team_id: teamId });
}

export async function confirmGroups(
  tournamentId: string,
  assignments: Record<string, number>
): Promise<ActionState> {
  return call(tournamentId, "confirm_groups", {
    p_tournament_id: tournamentId,
    p_assignments: assignments,
  });
}

function readScores(formData: FormData): { s1: number; s2: number } | { error: string } {
  const raw1 = String(formData.get("score1") ?? "");
  const raw2 = String(formData.get("score2") ?? "");
  if (raw1 === "" || raw2 === "") return { error: "두 팀의 점수를 모두 입력해 주세요." };
  const s1 = Number(raw1);
  const s2 = Number(raw2);
  const problem = validateScore(s1, s2);
  return problem ? { error: problem } : { s1, s2 };
}

export async function submitResult(
  tournamentId: string,
  matchId: string,
  asAdmin: boolean,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const scores = readScores(formData);
  if ("error" in scores) return { error: scores.error };
  return call(tournamentId, asAdmin ? "admin_set_result" : "submit_result", {
    p_match_id: matchId,
    p_score1: scores.s1,
    p_score2: scores.s2,
  });
}

export async function createKnockout(
  tournamentId: string,
  pairs: [string, string | null][]
): Promise<ActionState> {
  return call(tournamentId, "create_knockout", {
    p_tournament_id: tournamentId,
    p_pairs: pairs,
  });
}
