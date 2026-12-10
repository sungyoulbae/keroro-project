"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { errorMessage, type ActionState } from "@/lib/actions/result";
import { isGyeonggiRegion, validateShortName } from "@/lib/club/rules";
import { createClient } from "@/lib/supabase/server";

async function call(clubId: string, fn: string, args: Record<string, unknown>): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, args);
  if (error) return { error: errorMessage(error) };
  revalidatePath(`/clubs/${clubId}`);
  revalidatePath("/clubs");
  return { error: null };
}

export async function createClub(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const region = String(formData.get("region") ?? "");
  const shortName = String(formData.get("shortName") ?? "");
  if (!isGyeonggiRegion(region)) return { error: "경기도 시·군을 골라 주세요." };
  const problem = validateShortName(shortName);
  if (problem) return { error: problem };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_club", {
    p_region: region,
    p_short_name: shortName.trim(),
  });
  if (error) return { error: errorMessage(error) };
  revalidatePath("/clubs");
  redirect(`/clubs/${data}`);
}

export async function requestJoin(clubId: string): Promise<ActionState> {
  return call(clubId, "request_join", { p_club_id: clubId });
}

export async function cancelJoinRequest(clubId: string): Promise<ActionState> {
  return call(clubId, "cancel_join_request", { p_club_id: clubId });
}

export async function respondJoinRequest(
  clubId: string,
  playerId: string,
  approve: boolean
): Promise<ActionState> {
  return call(clubId, "respond_join_request", {
    p_club_id: clubId,
    p_player_id: playerId,
    p_approve: approve,
  });
}

export async function leaveClub(clubId: string): Promise<ActionState> {
  return call(clubId, "leave_club", { p_club_id: clubId });
}

export async function removeMember(clubId: string, playerId: string): Promise<ActionState> {
  return call(clubId, "remove_member", { p_club_id: clubId, p_player_id: playerId });
}

export async function transferOperator(clubId: string, playerId: string): Promise<ActionState> {
  return call(clubId, "transfer_operator", { p_club_id: clubId, p_new_operator_id: playerId });
}
