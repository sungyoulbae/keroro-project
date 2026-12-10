"use client";

import { useActionState, useState } from "react";

import {
  revealTestAccounts,
  signInAsTestAccount,
  type RevealState,
} from "@/app/(auth)/test-login-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const initialReveal: RevealState = { error: null, gate: null, accounts: [] };

/** 개발용: 목록 비밀번호를 넣으면 테스트 계정 목록이 열리고, 누르면 그 계정으로 로그인한다. */
export function TestLoginPanel({ gateHint }: { gateHint: string }) {
  const [asking, setAsking] = useState(false);
  const [reveal, revealAction, revealing] = useActionState(revealTestAccounts, initialReveal);
  const [login, loginAction, signingIn] = useActionState(signInAsTestAccount, { error: null });
  const opened = reveal.accounts.length > 0;

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>테스트 계정</CardTitle>
        <CardDescription>테스트용 계정입니다. 계정을 누르면 그 계정으로 로그인합니다.</CardDescription>
      </CardHeader>
      <CardContent>
        {opened ? (
          <form action={loginAction} className="flex flex-col gap-3">
            <input type="hidden" name="gate" value={reveal.gate ?? ""} />
            <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
              {reveal.accounts.map((a) => (
                <li key={a.email}>
                  <Button
                    type="submit"
                    name="email"
                    value={a.email}
                    variant="outline"
                    disabled={signingIn}
                    className="w-full justify-between"
                  >
                    <span>{a.name}</span>
                    <span className="text-xs text-muted-foreground">{a.email}</span>
                  </Button>
                </li>
              ))}
            </ul>
            {login.error && <FieldError>{login.error}</FieldError>}
          </form>
        ) : asking ? (
          <form action={revealAction} className="flex flex-col gap-3">
            <Field>
              <FieldLabel htmlFor="gate">목록 비밀번호</FieldLabel>
              <div className="flex gap-2">
                <Input id="gate" name="gate" type="password" autoComplete="off" required autoFocus />
                <Button type="submit" disabled={revealing}>
                  {revealing ? "확인 중…" : "열기"}
                </Button>
              </div>
              <FieldDescription>목록 비밀번호는 {gateHint} 입니다.</FieldDescription>
            </Field>
            {reveal.error && <FieldError>{reveal.error}</FieldError>}
          </form>
        ) : (
          <Button variant="outline" className="w-full" onClick={() => setAsking(true)}>
            테스트 계정 보기
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
