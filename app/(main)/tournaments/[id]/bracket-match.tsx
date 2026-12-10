"use client";

import { useState } from "react";

import { ScoreForm } from "@/app/(main)/tournaments/[id]/score-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Match } from "@/lib/tournament/types";

export type BracketTeam = { id: string; players: [string, string] } | null;

type Props = {
  tournamentId: string;
  match: Match;
  label: string;
  team1: BracketTeam;
  team2: BracketTeam;
  isMine: boolean;
  canSubmit: boolean;
  canAdminEdit: boolean;
};

/** 대진표 안의 경기 카드. 두 팀을 위아래로 두고, 결과 입력은 대화상자로 연다. */
export function BracketMatch({ tournamentId, match, label, team1, team2, isMine, canSubmit, canAdminEdit }: Props) {
  const [open, setOpen] = useState(false);
  const hasScore = match.score1 !== null && match.score2 !== null;
  const winner = match.isBye ? 1 : hasScore ? (match.score1! > match.score2! ? 1 : 2) : null;
  const canAct = canSubmit || canAdminEdit;
  const asAdmin = !canSubmit && canAdminEdit;
  const name1 = team1 ? team1.players.join(" · ") : "";
  const name2 = team2 ? team2.players.join(" · ") : "";

  return (
    <div
      role="group"
      aria-label={label}
      data-mine={isMine || undefined}
      className="relative w-full overflow-hidden rounded-xl border bg-card text-xs data-mine:border-primary data-mine:bg-primary/5"
    >
      <TeamLine team={team1} score={match.score1} state={winner === null ? null : winner === 1} />
      <div className="border-t" />
      {match.isBye ? (
        <p className="flex min-h-11 items-center px-2 text-muted-foreground">부전승</p>
      ) : (
        <TeamLine team={team2} score={match.score2} state={winner === null ? null : winner === 2} />
      )}
      {isMine && <span className="sr-only">내 경기</span>}
      {canAct && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            render={<Button variant="ghost" size="xs" className="w-full rounded-none border-t" />}
          >
            {asAdmin && hasScore ? "결과 수정" : "결과 입력"}
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{label} 결과</DialogTitle>
              <DialogDescription>
                {name1} 대 {name2}
              </DialogDescription>
            </DialogHeader>
            <ScoreForm
              tournamentId={tournamentId}
              match={match}
              team1Name={name1}
              team2Name={name2}
              asAdmin={asAdmin}
              onDone={() => setOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/** state: true 이긴 팀, false 진 팀, null 아직 결과 없음 */
function TeamLine({ team, score, state }: { team: BracketTeam; score: number | null; state: boolean | null }) {
  return (
    <div
      className={cn(
        "flex min-h-11 items-center justify-between gap-1 px-2 py-1.5",
        state === true && "font-semibold text-primary",
        state === false && "text-muted-foreground"
      )}
    >
      {team ? (
        <span className="flex min-w-0 flex-col leading-4">
          <span className="truncate">{team.players[0]}</span>
          <span className="truncate">{team.players[1]}</span>
          {state === true && <span className="sr-only">(승)</span>}
        </span>
      ) : (
        <span className="text-muted-foreground">미정</span>
      )}
      {score !== null && <span className="tabular-nums font-semibold">{score}</span>}
    </div>
  );
}
