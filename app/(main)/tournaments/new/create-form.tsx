"use client";

import { useActionState } from "react";

import { createTournament } from "@/app/(main)/tournaments/new/actions";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { initialActionState } from "@/lib/actions/result";

export function CreateTournamentForm({ defaultDate }: { defaultDate: string }) {
  const [state, action, pending] = useActionState(createTournament, initialActionState);

  return (
    <form action={action} className="max-w-md">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="name">대회 이름</FieldLabel>
          <Input id="name" name="name" maxLength={60} required />
        </Field>
        <Field>
          <FieldLabel htmlFor="heldOn">날짜</FieldLabel>
          <Input id="heldOn" name="heldOn" type="date" defaultValue={defaultDate} required />
        </Field>
        {state.error && <FieldError>{state.error}</FieldError>}
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? "만드는 중…" : "대회 만들기"}
        </Button>
      </FieldGroup>
    </form>
  );
}
