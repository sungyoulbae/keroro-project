"use client";

import { useState } from "react";

import { ScoreForm } from "@/app/(main)/tournaments/[id]/score-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Match } from "@/lib/tournament/types";

type Props = {
  tournamentId: string;
  match: Match;
  team1Name: string;
  team2Name: string;
  isMine: boolean;
  canSubmit: boolean;
  canAdminEdit: boolean;
};

/** 예선 경기 한 줄. 본선 경기는 대진표(knockout-bracket.tsx)가 그린다. */
export function MatchRow({
  tournamentId,
  match,
  team1Name,
  team2Name,
  isMine,
  canSubmit,
  canAdminEdit,
}: Props) {
  const [editing, setEditing] = useState(false);
  const asAdmin = !canSubmit && canAdminEdit;
  const hasScore = match.score1 !== null && match.score2 !== null;
  const winner1 = hasScore && match.score1! > match.score2!;
  const winner2 = hasScore && match.score2! > match.score1!;
  const showForm = canSubmit || (canAdminEdit && editing);

  return (
    <div
      data-mine={isMine || undefined}
      className="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm data-mine:border-primary data-mine:bg-primary/5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span className={winner1 ? "font-semibold" : undefined}>{team1Name}</span>
          <span className="tabular-nums font-semibold">
            {hasScore ? `${match.score1} : ${match.score2}` : "vs"}
          </span>
          <span className={winner2 ? "text-right font-semibold" : "text-right"}>{team2Name}</span>
        </div>
        <div className="flex items-center gap-2">
          {isMine && <Badge>내 경기</Badge>}
          {canAdminEdit && !canSubmit && !editing && (
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              {hasScore ? "결과 수정" : "결과 입력"}
            </Button>
          )}
        </div>
      </div>

      {showForm && (
        <ScoreForm
          tournamentId={tournamentId}
          match={match}
          team1Name={team1Name}
          team2Name={team2Name}
          asAdmin={asAdmin}
          onDone={() => setEditing(false)}
          onCancel={editing ? () => setEditing(false) : undefined}
        />
      )}
    </div>
  );
}
