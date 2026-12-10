import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type Player = { id: string; displayName: string };

// 서명을 검증한 토큰으로 로그인한 플레이어를 확인한다. 로그인하지 않았으면 null.
export async function getPlayer(): Promise<Player | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("id", id)
    .single();
  return { id, displayName: profile?.display_name ?? "" };
}

// 로그인이 필요한 화면에서 쓴다. 로그인하지 않았으면 로그인 화면으로 보낸다.
export async function requirePlayer(): Promise<Player> {
  const player = await getPlayer();
  if (!player) redirect("/login");
  return player;
}
