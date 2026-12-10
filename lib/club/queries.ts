import type { Player } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ClubSummary = {
  id: string;
  name: string;
  operator: Player;
  memberCount: number;
  memberIds: string[];
};

export type ClubMember = Player & { joinedAt: string };

export type ClubDetail = {
  id: string;
  name: string;
  region: string;
  createdAt: string;
  operator: Player;
  createdBy: Player;
  members: ClubMember[];
  /** RLS 때문에 운영자에게는 모든 대기 신청이, 다른 사람에게는 자기 신청만 보인다. */
  requests: (Player & { requestedAt: string })[];
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ProfileRef = { id: string; display_name: string } | null;
const toPlayer = (p: unknown, fallbackId: string): Player => {
  const ref = p as ProfileRef;
  return { id: ref?.id ?? fallbackId, displayName: ref?.display_name ?? "" };
};

export async function listClubs(): Promise<ClubSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clubs")
    .select(
      "id, name, operator_id, operator:profiles!clubs_operator_id_fkey(id, display_name), club_members(player_id)"
    )
    .order("name");
  if (error) throw error;
  return (data ?? []).map((c) => {
    const memberIds = (c.club_members as unknown as { player_id: string }[]).map((m) => m.player_id);
    return {
      id: c.id,
      name: c.name,
      operator: toPlayer(c.operator, c.operator_id),
      memberCount: memberIds.length,
      memberIds,
    };
  });
}

/** 내가 운영하는 클럽(없으면 null) */
export async function getOperatingClubId(playerId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("clubs").select("id").eq("operator_id", playerId).maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export async function getClub(id: string): Promise<ClubDetail | null> {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const [clubRes, membersRes, requestsRes] = await Promise.all([
    supabase
      .from("clubs")
      .select(
        "id, name, region, created_at, operator_id, created_by, operator:profiles!clubs_operator_id_fkey(id, display_name), creator:profiles!clubs_created_by_fkey(id, display_name)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("club_members")
      .select("player_id, joined_at, player:profiles(id, display_name)")
      .eq("club_id", id)
      .order("joined_at"),
    supabase
      .from("club_join_requests")
      .select("player_id, created_at, player:profiles(id, display_name)")
      .eq("club_id", id)
      .order("created_at"),
  ]);
  if (clubRes.error) throw clubRes.error;
  if (membersRes.error) throw membersRes.error;
  if (requestsRes.error) throw requestsRes.error;
  const c = clubRes.data;
  if (!c) return null;

  return {
    id: c.id,
    name: c.name,
    region: c.region,
    createdAt: c.created_at,
    operator: toPlayer(c.operator, c.operator_id),
    createdBy: toPlayer(c.creator, c.created_by),
    members: (membersRes.data ?? []).map((m) => ({
      ...toPlayer(m.player, m.player_id),
      joinedAt: m.joined_at,
    })),
    requests: (requestsRes.data ?? []).map((r) => ({
      ...toPlayer(r.player, r.player_id),
      requestedAt: r.created_at,
    })),
  };
}
