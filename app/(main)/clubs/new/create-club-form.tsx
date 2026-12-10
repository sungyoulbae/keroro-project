"use client";

import { useActionState, useState } from "react";

import { createClub } from "@/app/(main)/clubs/actions";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { initialActionState } from "@/lib/actions/result";
import { clubName, GYEONGGI_REGIONS } from "@/lib/club/rules";

export function CreateClubForm() {
  const [state, action, pending] = useActionState(createClub, initialActionState);
  const [region, setRegion] = useState<string | null>(null);
  const [shortName, setShortName] = useState("");
  const preview = clubName(region ?? "시·군", shortName.trim() || "클럽 이름");

  return (
    <form action={action} className="flex flex-col gap-6">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="region">지역 (경기도 시·군)</FieldLabel>
          <input type="hidden" name="region" value={region ?? ""} />
          <Select value={region} onValueChange={(v) => setRegion(v as string | null)}>
            <SelectTrigger id="region" className="w-40">
              <SelectValue placeholder="시·군 선택" />
            </SelectTrigger>
            <SelectContent>
              {GYEONGGI_REGIONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="shortName">클럽 이름</FieldLabel>
          <Input
            id="shortName"
            name="shortName"
            maxLength={20}
            required
            value={shortName}
            onChange={(e) => setShortName(e.target.value)}
          />
          <FieldDescription>
            1–20자, 밑줄(_) 없이 적어 주세요. 만들어질 이름:{" "}
            <span className="font-medium text-foreground">{preview}</span>
          </FieldDescription>
        </Field>
        {state.error && <FieldError>{state.error}</FieldError>}
      </FieldGroup>
      <Button type="submit" className="self-start" disabled={pending || !region}>
        {pending ? "만드는 중…" : "클럽 만들기"}
      </Button>
    </form>
  );
}
