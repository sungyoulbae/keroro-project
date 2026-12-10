"use client";

import { useMemo, useState, useTransition } from "react";

import { createKnockout } from "@/app/(main)/tournaments/[id]/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildRandomKnockout,
  selectQualifiers,
  type KnockoutPair,
  type StandingRow,
} from "@/lib/tournament/rules";

type GroupStanding = { groupNo: number; rows: StandingRow[] };

type Props = {
  tournamentId: string;
  groups: GroupStanding[];
  names: Record<string, string>;
};

const BYE = "__bye__";

export function KnockoutSetup({ tournamentId, groups, names }: Props) {
  const smallest = Math.min(...groups.map((g) => g.rows.length));
  const [perGroup, setPerGroup] = useState(Math.min(2, smallest));
  const [picked, setPicked] = useState<Record<number, string[]>>({});
  const [pairs, setPairs] = useState<KnockoutPair[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selections = useMemo(
    () => groups.map((g) => ({ groupNo: g.groupNo, ...selectQualifiers(g.rows, perGroup) })),
    [groups, perGroup]
  );
  const qualifiers = selections.flatMap((s) => [
    ...s.locked.map((teamId) => ({ teamId, groupNo: s.groupNo })),
    ...(picked[s.groupNo] ?? []).map((teamId) => ({ teamId, groupNo: s.groupNo })),
  ]);
  const choicesDone = selections.every(
    (s) => (picked[s.groupNo] ?? []).length === s.need
  );
  const qualifierIds = qualifiers.map((q) => q.teamId);

  const resetBracket = () => {
    setPairs(null);
    setError(null);
  };

  const setSlot = (match: number, side: 0 | 1, value: string) => {
    setPairs((prev) => {
      if (!prev) return prev;
      const next = prev.map((p) => [...p] as KnockoutPair);
      if (side === 0) next[match][0] = value;
      else next[match][1] = value === BYE ? null : value;
      return next;
    });
  };

  const placed = (pairs ?? []).flat().filter((x): x is string => x !== null);
  const bracketValid =
    pairs !== null &&
    placed.length === qualifierIds.length &&
    new Set(placed).size === placed.length &&
    qualifierIds.every((id) => placed.includes(id));

  return (
    <div className="flex flex-col gap-5">
      <Field className="w-40">
        <FieldLabel htmlFor="perGroup">그룹당 진출 팀 수</FieldLabel>
        <Input
          id="perGroup"
          type="number"
          min={1}
          max={smallest}
          value={perGroup}
          onChange={(e) => {
            setPerGroup(Math.min(smallest, Math.max(1, Number(e.target.value) || 1)));
            setPicked({});
            resetBracket();
          }}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        {selections.map((s) => (
          <div key={s.groupNo} className="flex flex-col gap-2 rounded-2xl border px-4 py-3 text-sm">
            <span className="font-medium">{s.groupNo}그룹 진출</span>
            {s.locked.map((id) => (
              <span key={id}>{names[id]}</span>
            ))}
            {s.need > 0 && (
              <div className="flex flex-col gap-2">
                <FieldDescription>
                  같은 순위 팀 중 {s.need}팀을 골라 주세요.
                </FieldDescription>
                {s.candidates.map((id) => {
                  const chosen = (picked[s.groupNo] ?? []).includes(id);
                  return (
                    <label key={id} className="flex items-center gap-2">
                      <Checkbox
                        checked={chosen}
                        onCheckedChange={(checked) => {
                          resetBracket();
                          setPicked((prev) => {
                            const current = prev[s.groupNo] ?? [];
                            const next = checked
                              ? [...current, id].slice(-s.need)
                              : current.filter((x) => x !== id);
                            return { ...prev, [s.groupNo]: next };
                          });
                        }}
                      />
                      {names[id]}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={!choicesDone || qualifiers.length < 2}
          onClick={() => {
            setError(null);
            setPairs(buildRandomKnockout(qualifiers));
          }}
        >
          {pairs ? "랜덤으로 다시 만들기" : "랜덤으로 대진 만들기"}
        </Button>
      </div>
      {!choicesDone && (
        <FieldDescription>진출 팀을 모두 정하면 대진을 만들 수 있습니다.</FieldDescription>
      )}

      {pairs && (
        <div className="flex flex-col gap-3">
          <FieldDescription>
            각 자리의 팀을 바꿔 직접 대진을 정할 수 있습니다. 같은 팀이 두 번 들어가거나 빠진 팀이 있으면 확정할 수 없습니다.
          </FieldDescription>
          <ol className="flex flex-col gap-2">
            {pairs.map((pair, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="w-14 text-muted-foreground">{i + 1}경기</span>
                {([0, 1] as const).map((side) => (
                  <Select
                    key={side}
                    value={pair[side] ?? BYE}
                    onValueChange={(v) => setSlot(i, side, String(v))}
                  >
                    <SelectTrigger className="w-48" aria-label={`${i + 1}경기 ${side + 1}번 자리`}>
                      <SelectValue>
                        {(v: string) => (v === BYE ? "부전승" : names[v])}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {side === 1 && <SelectItem value={BYE}>부전승</SelectItem>}
                      {qualifierIds.map((id) => (
                        <SelectItem key={id} value={id}>
                          {names[id]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ))}
              </li>
            ))}
          </ol>
        </div>
      )}

      {error && <FieldError>{error}</FieldError>}
      {pairs && (
        <Button
          className="self-start"
          disabled={pending || !bracketValid}
          onClick={() =>
            startTransition(async () => {
              const result = await createKnockout(tournamentId, pairs);
              setError(result.error);
            })
          }
        >
          {pending ? "확정 중…" : "본선 대진 확정"}
        </Button>
      )}
    </div>
  );
}
