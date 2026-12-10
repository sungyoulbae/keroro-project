import { createClient } from "@/lib/supabase/server";
import type { Player } from "@/lib/auth";
import type {
  Match,
  Team,
  TournamentDetail,
  TournamentSummary,
} from "@/lib/tournament/types";

export async function listTournamentDates(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("tournaments").select("held_on");
  if (error) throw error;
  return [...new Set((data ?? []).map((t) => t.held_on as string))];
}

export async function listTournamentsOn(date: string): Promise<TournamentSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select("id, name, held_on, stage, admin:profiles!tournaments_admin_id_fkey(display_name), teams(count)")
    .eq("held_on", date)
    .order("created_at");
  if (error) throw error;
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    heldOn: t.held_on,
    stage: t.stage,
    adminName: (t.admin as unknown as { display_name: string } | null)?.display_name ?? "",
    teamCount: (t.teams as unknown as { count: number }[])[0]?.count ?? 0,
  }));
}

export async function listPlayers(): Promise<Player[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name")
    .order("display_name");
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: p.id, displayName: p.display_name }));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getTournament(id: string): Promise<TournamentDetail | null> {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const [tournamentRes, teamsRes, matchesRes] = await Promise.all([
    supabase
      .from("tournaments")
      .select("id, name, held_on, stage, group_count, admin_id")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("teams")
      .select("id, player1_id, player2_id, group_no, created_at")
      .eq("tournament_id", id)
      .order("created_at"),
    supabase
      .from("matches")
      .select("id, stage, group_no, round, position, team1_id, team2_id, score1, score2, is_bye")
      .eq("tournament_id", id)
      .order("position"),
  ]);
  if (tournamentRes.error) throw tournamentRes.error;
  if (teamsRes.error) throw teamsRes.error;
  if (matchesRes.error) throw matchesRes.error;
  const t = tournamentRes.data;
  if (!t) return null;

  const playerIds = new Set<string>([t.admin_id]);
  for (const team of teamsRes.data ?? []) {
    playerIds.add(team.player1_id);
    playerIds.add(team.player2_id);
  }
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", [...playerIds]);
  if (error) throw error;
  const byId = new Map<string, Player>(
    (profiles ?? []).map((p) => [p.id, { id: p.id, displayName: p.display_name }])
  );
  const player = (pid: string): Player => byId.get(pid) ?? { id: pid, displayName: "" };

  const teams: Team[] = (teamsRes.data ?? []).map((team) => ({
    id: team.id,
    player1: player(team.player1_id),
    player2: player(team.player2_id),
    groupNo: team.group_no,
  }));
  const matches: Match[] = (matchesRes.data ?? []).map((m) => ({
    id: m.id,
    stage: m.stage,
    groupNo: m.group_no,
    round: m.round,
    position: m.position,
    team1Id: m.team1_id,
    team2Id: m.team2_id,
    score1: m.score1,
    score2: m.score2,
    isBye: m.is_bye,
  }));

  return {
    id: t.id,
    name: t.name,
    heldOn: t.held_on,
    stage: t.stage,
    groupCount: t.group_count,
    admin: player(t.admin_id),
    teams,
    matches,
  };
}
