"use client";

import { useActionState, useState } from "react";

import { submitResult } from "@/app/(main)/tournaments/[id]/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/actions/result";
import { cn } from "@/lib/utils";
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
  const [state, action, pending] = useActionState(
    async (prev: typeof initialActionState, formData: FormData) => {
      const result = await submitResult(tournamentId, match.id, asAdmin, prev, formData);
      if (!result.error) setEditing(false);
      return result;
    },
    initialActionState
  );
  const hasScore = match.score1 !== null && match.score2 !== null;
  const winner1 = hasScore && match.score1! > match.score2!;
  const winner2 = hasScore && match.score2! > match.score1!;
  const showForm = canSubmit || (canAdminEdit && editing);
  // 본선은 이긴 팀을 색으로, 진 팀을 흐리게 구분한다. 예선은 굵기만 바꾼다.
  const colorWinner = match.stage === "knockout" && hasScore;
  const teamClass = (won: boolean) =>
    cn(won && "font-semibold", colorWinner && (won ? "text-primary" : "text-muted-foreground"));

  if (match.isBye) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm">
        <span className="font-semibold text-primary">{team1Name}</span>
        <Badge variant="outline">부전승</Badge>
      </div>
    );
  }

  return (
    <div
      data-mine={isMine || undefined}
      className="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm data-mine:border-primary data-mine:bg-primary/5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span className={teamClass(winner1)}>
            {team1Name || "미정"}
            {winner1 && <span className="sr-only"> (승)</span>}
          </span>
          <span className="tabular-nums font-semibold text-foreground">
            {hasScore ? `${match.score1} : ${match.score2}` : "vs"}
          </span>
          <span className={cn("text-right", teamClass(winner2))}>
            {team2Name || "미정"}
            {winner2 && <span className="sr-only"> (승)</span>}
          </span>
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
        <form action={action} className="flex flex-wrap items-center gap-2">
          <Input
            name="score1"
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={`${team1Name} 점수`}
            defaultValue={match.score1 ?? undefined}
            className="w-20"
            required
          />
          <span>:</span>
          <Input
            name="score2"
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={`${team2Name} 점수`}
            defaultValue={match.score2 ?? undefined}
            className="w-20"
            required
          />
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "저장 중…" : asAdmin ? "결과 저장" : "결과 입력"}
          </Button>
          {editing && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
              취소
            </Button>
          )}
          {state.error && <FieldError className="w-full">{state.error}</FieldError>}
        </form>
      )}
    </div>
  );
}
