"use client";

import { useActionState } from "react";

import { submitResult } from "@/app/(main)/tournaments/[id]/actions";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/actions/result";
import type { Match } from "@/lib/tournament/types";

type Props = {
  tournamentId: string;
  match: Match;
  team1Name: string;
  team2Name: string;
  asAdmin: boolean;
  onDone?: () => void;
  onCancel?: () => void;
};

/** 한 경기의 1세트 점수를 입력하거나 고치는 폼. 예선 경기 줄과 본선 대진표가 함께 쓴다. */
export function ScoreForm({ tournamentId, match, team1Name, team2Name, asAdmin, onDone, onCancel }: Props) {
  const [state, action, pending] = useActionState(
    async (prev: typeof initialActionState, formData: FormData) => {
      const result = await submitResult(tournamentId, match.id, asAdmin, prev, formData);
      if (!result.error) onDone?.();
      return result;
    },
    initialActionState
  );

  return (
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
      {onCancel && (
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          취소
        </Button>
      )}
      {state.error && <FieldError className="w-full">{state.error}</FieldError>}
    </form>
  );
}
