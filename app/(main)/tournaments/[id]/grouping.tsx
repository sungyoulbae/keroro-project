"use client";

import { useState, useTransition } from "react";

import { confirmGroups } from "@/app/(main)/tournaments/[id]/actions";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { assignRandomGroups } from "@/lib/tournament/rules";
import type { Team } from "@/lib/tournament/types";
import { teamName } from "@/lib/tournament/view";

export function GroupingPanel({ tournamentId, teams }: { tournamentId: string; teams: Team[] }) {
  const maxGroups = Math.max(1, Math.floor(teams.length / 2));
  const [groupCount, setGroupCount] = useState(Math.min(2, maxGroups));
  const [assignments, setAssignments] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (teams.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">
        두 팀 이상 신청하면 조편성을 할 수 있습니다.
      </p>
    );
  }

  const groups = Array.from({ length: groupCount }, (_, i) => i + 1);
  const allAssigned = teams.every((t) => assignments[t.id] >= 1 && assignments[t.id] <= groupCount);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-32">
          <FieldLabel htmlFor="groupCount">그룹 수</FieldLabel>
          <Input
            id="groupCount"
            type="number"
            min={1}
            max={maxGroups}
            value={groupCount}
            onChange={(e) => {
              const n = Math.min(maxGroups, Math.max(1, Number(e.target.value) || 1));
              setGroupCount(n);
              setAssignments({});
            }}
          />
        </Field>
        <Button
          variant="outline"
          onClick={() => {
            setError(null);
            setAssignments(assignRandomGroups(teams.map((t) => t.id), groupCount));
          }}
        >
          랜덤으로 나누기
        </Button>
      </div>
      <FieldDescription>
        랜덤으로 나눈 뒤 팀별로 그룹을 바꿀 수 있습니다. 확정하면 신청이 마감되고 예선 경기가 만들어집니다.
      </FieldDescription>

      <ul className="flex flex-col divide-y rounded-2xl border">
        {teams.map((team) => (
          <li key={team.id} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="text-sm">{teamName(team)}</span>
            <Select
              value={assignments[team.id] ? String(assignments[team.id]) : null}
              onValueChange={(v) =>
                setAssignments((prev) => ({ ...prev, [team.id]: Number(v) }))
              }
            >
              <SelectTrigger className="w-28" aria-label={`${teamName(team)} 그룹`}>
                <SelectValue placeholder="그룹 선택">
                  {(v: string | null) => (v ? `${v}그룹` : "그룹 선택")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {groups.map((g) => (
                  <SelectItem key={g} value={String(g)}>
                    {g}그룹
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        ))}
      </ul>

      {error && <FieldError>{error}</FieldError>}
      <Button
        className="self-start"
        disabled={pending || !allAssigned}
        onClick={() =>
          startTransition(async () => {
            const result = await confirmGroups(tournamentId, assignments);
            setError(result.error);
          })
        }
      >
        {pending ? "확정 중…" : "조편성 확정"}
      </Button>
    </div>
  );
}
