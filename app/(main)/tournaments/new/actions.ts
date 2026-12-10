"use server";

import { redirect } from "next/navigation";

import { errorMessage, type ActionState } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";
import { isDateString } from "@/lib/tournament/dates";

export async function createTournament(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const heldOn = String(formData.get("heldOn") ?? "");
  if (!name) return { error: "대회 이름을 입력해 주세요." };
  if (name.length > 60) return { error: "대회 이름은 60자 이하로 정해 주세요." };
  if (!isDateString(heldOn)) return { error: "대회 날짜를 골라 주세요." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_tournament", {
    p_name: name,
    p_held_on: heldOn,
  });
  if (error) return { error: errorMessage(error) };
  redirect(`/tournaments/${data}`);
}
