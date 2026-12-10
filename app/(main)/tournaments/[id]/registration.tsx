"use client";

import { useActionState, useState, useTransition } from "react";

import { cancelTeam, registerTeam } from "@/app/(main)/tournaments/[id]/actions";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { initialActionState } from "@/lib/actions/result";
import type { Player } from "@/lib/auth";

export function RegisterForm({
  tournamentId,
  candidates,
}: {
  tournamentId: string;
  candidates: Player[];
}) {
  const [partner, setPartner] = useState<Player | null>(null);
  const [state, action, pending] = useActionState(
    registerTeam.bind(null, tournamentId),
    initialActionState
  );

  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field className="sm:max-w-xs">
        <FieldLabel htmlFor="partner">파트너</FieldLabel>
        <Combobox
          items={candidates}
          value={partner}
          onValueChange={(value) => setPartner(value as Player | null)}
          itemToStringLabel={(p) => (p as Player).displayName}
        >
          <ComboboxInput id="partner" placeholder="표시 이름으로 찾기" />
          <ComboboxContent>
            <ComboboxEmpty>찾는 플레이어가 없습니다.</ComboboxEmpty>
            <ComboboxList>
              {(p: Player) => (
                <ComboboxItem key={p.id} value={p}>
                  {p.displayName}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <input type="hidden" name="partnerId" value={partner?.id ?? ""} />
      </Field>
      <Button type="submit" disabled={pending || !partner}>
        {pending ? "신청 중…" : "팀으로 신청"}
      </Button>
      {state.error && <FieldError className="sm:self-center">{state.error}</FieldError>}
    </form>
  );
}

export function CancelTeamButton({ tournamentId, teamId }: { tournamentId: string; teamId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      {error && <span className="text-sm text-destructive">{error}</span>}
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await cancelTeam(tournamentId, teamId);
            setError(result.error);
          })
        }
      >
        {pending ? "취소 중…" : "신청 취소"}
      </Button>
    </div>
  );
}
