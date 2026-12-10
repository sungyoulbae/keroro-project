"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { initialActionState, type ActionState } from "@/lib/actions/result";

type Props = {
  mode: "login" | "signup";
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
};

export function AuthForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const isSignup = mode === "signup";

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="font-heading text-xl">
          {isSignup ? "가입하기" : "로그인"}
        </CardTitle>
        <CardDescription>
          {isSignup
            ? "표시 이름은 다른 플레이어가 파트너로 찾을 때 보입니다."
            : "가입한 이메일과 비밀번호로 로그인하세요."}
        </CardDescription>
      </CardHeader>
      <form action={formAction}>
        <CardContent>
          <FieldGroup>
            {isSignup && (
              <Field>
                <FieldLabel htmlFor="displayName">표시 이름</FieldLabel>
                <Input id="displayName" name="displayName" maxLength={30} required />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="email">이메일</FieldLabel>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">비밀번호</FieldLabel>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={isSignup ? "new-password" : "current-password"}
                minLength={6}
                required
              />
            </Field>
            {state.error && <FieldError>{state.error}</FieldError>}
          </FieldGroup>
        </CardContent>
        <CardFooter className="mt-6 flex flex-col items-stretch gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "처리 중…" : isSignup ? "가입하기" : "로그인"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {isSignup ? "이미 계정이 있나요? " : "처음이신가요? "}
            <Link
              href={isSignup ? "/login" : "/signup"}
              className="font-medium text-foreground underline underline-offset-4"
            >
              {isSignup ? "로그인" : "가입하기"}
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
